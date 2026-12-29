-- Snap each crash to the road network, then score 1 km sections.
--
-- Only crashes with a named place ("spot") are used. A crash counts 3 points if
-- someone died, 1 if people were only hurt, plus 1 for every second extra death,
-- up to 8 points. News locations are rough, so a crash also counts for sections
-- up to 3 km away along the same road, less with distance.
create function public.snap_crashes() returns void
language sql set search_path = 'public'
as $$
  update crashes c set road_id = r.id, on_road = st_closestpoint(r.geom, c.geom)
  from crashes c2
  left join lateral (
    select id, geom from roads
    where (c2.road is null or roads.ref = c2.road) and st_dwithin(roads.geom, c2.geom, 0.03)
    order by roads.geom <-> c2.geom limit 1
  ) r on true
  where c2.id = c.id and c.precision = 'spot';
$$;

create view public.sections with (security_invoker = true) as
with hits as (
  select c.id, c.deaths, c.injuries, c.happened_on, coalesce(nullif(r.ref, ''), nullif(r.name, ''), 'road ' || r.id) as road, c.on_road::geography as g,
         least(8, case when c.deaths > 0 then 3 + (c.deaths - 1) / 2 else 1 end) as points
  from crashes c join roads r on r.id = c.road_id
  where c.precision = 'spot'
), cells as (
  -- a 1 km section is the square kilometre of the road that holds the crash
  select distinct on (road, st_snaptogrid(st_transform(g::geometry, 32642), 1000)) id, road, g from hits
  order by road, st_snaptogrid(st_transform(g::geometry, 32642), 1000), points desc
)
select s.id, s.road, st_x(s.g::geometry) as lon, st_y(s.g::geometry) as lat,
       round(sum(h.points * (1 - st_distance(s.g, h.g) / 3000 * 0.75))::numeric, 2) as score,
       count(*)::int as crashes, sum(h.deaths)::int as deaths, sum(h.injuries)::int as injuries,
       array_agg(h.id order by h.happened_on desc) as crash_ids
from cells s join hits h on h.road = s.road and st_dwithin(s.g, h.g, 3000)
group by s.id, s.road, s.g;

grant select on public.sections to app_user;

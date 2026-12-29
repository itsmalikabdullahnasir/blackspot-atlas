import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "pipeline"))
from collect import looks_like_crash  # noqa: E402


@pytest.mark.parametrize(
    "slug,want",
    [
        ("18-die-in-punjab-road-crashes", True),
        ("man-killed-motorcyclist-injured-kot-addu-road-accident", True),
        ("seven-killed-as-bus-plunges-into-ravine-near-harnai", True),
        ("groom-killed-bride-hurt-in-road-crash", True),
        ("five-killed-in-fog-triggered-road-crashes", True),
        ("helicopter-crash-kills-four-in-nepal", False),
        ("psx-plunges-2852-points-on-us-treasury-move", False),
        ("coal-mine-accident-claims-life-another-labourer-shangla", False),
        ("zelda-movie-trailer-brings-ocarina-of-time", False),
        ("prisoner-killed-in-gun-attack-on-police-van-in-swabi", False),
    ],
)
def test_picks_road_crashes(slug, want):
    assert looks_like_crash("https://example.com/x/" + slug) is want

import numpy as np
import pytest

from soil_helpers import classify_visual_soil_texture


@pytest.mark.parametrize(
    ("soil_type", "rgb"),
    [
        ("peaty", (55, 45, 35)),
        ("clay", (150, 70, 45)),
        ("sandy", (220, 190, 130)),
        ("silty", (155, 145, 130)),
        ("chalky", (225, 220, 205)),
        ("loamy", (110, 80, 55)),
    ],
)
def test_visual_texture_estimate_returns_expected_soil_type(soil_type, rgb):
    image = np.full((32, 32, 3), rgb, dtype=np.uint8)

    result = classify_visual_soil_texture(image)

    assert result["soil_type"] == soil_type
    assert result["classification_method"] == "visual_heuristic"
    assert result["scores"].keys() == {
        "clay", "sandy", "silty", "peaty", "chalky", "loamy"
    }
    assert all(0 <= score <= 1 for score in result["scores"].values())


def test_visual_texture_estimate_is_unknown_when_no_soil_pixels_remain():
    image = np.full((32, 32, 3), (55, 45, 35), dtype=np.uint8)
    green_mask = np.ones((32, 32), dtype=bool)

    result = classify_visual_soil_texture(image, green_mask)

    assert result["soil_type"] == "unknown"
    assert result["confidence"] == 0


def test_visual_texture_estimate_rejects_mismatched_mask():
    image = np.zeros((32, 32, 3), dtype=np.uint8)

    with pytest.raises(ValueError, match="dimensions"):
        classify_visual_soil_texture(image, np.zeros((16, 16), dtype=bool))

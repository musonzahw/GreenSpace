import pytest

from soil_helpers import get_soil_crop_guidance


EXPECTED_CLASSES = {"sandy", "clay", "silty", "chalky", "peaty", "loamy"}


@pytest.mark.parametrize("soil_type", sorted(EXPECTED_CLASSES))
def test_crop_guidance_is_available_for_each_texture_class(soil_type):
    guidance = get_soil_crop_guidance(soil_type)

    assert guidance["soil_type"] == soil_type
    assert guidance["generally_suitable"]
    assert guidance["more_difficult"]
    assert guidance["notes"]


def test_sandy_guidance_keeps_irrigation_condition_separate():
    guidance = get_soil_crop_guidance("sandy")

    assert guidance["suitable_with_condition"] == {
        "condition": "Reliable irrigation is important.",
        "plants": ["Maize", "Millet", "Barley"],
    }


def test_unknown_texture_does_not_make_crop_claims():
    guidance = get_soil_crop_guidance("unknown")

    assert guidance["generally_suitable"] == []
    assert guidance["suitable_with_condition"] is None
    assert guidance["more_difficult"] == []
    assert "confirm the soil type" in guidance["notes"][0]


def test_texture_name_is_normalized():
    assert get_soil_crop_guidance(" LoAmY ")["soil_type"] == "loamy"

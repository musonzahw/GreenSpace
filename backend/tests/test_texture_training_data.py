import os

import pytest
from PIL import Image

from ml.training.train_soil_texture import CLASSES, validate_dataset


def _make_dataset(root, duplicate_across_splits=False):
    for split_index, split in enumerate(("train", "val", "test")):
        for class_index, class_name in enumerate(CLASSES):
            folder = root / split / class_name
            folder.mkdir(parents=True)
            color = (split_index * 50 + class_index, 20, 200)
            if duplicate_across_splits and split == "val" and class_name == CLASSES[0]:
                color = (class_index, 20, 200)
            Image.new("RGB", (20, 20), color).save(folder / "sample.png")


def test_validate_dataset_accepts_six_classes_in_each_split(tmp_path):
    _make_dataset(tmp_path)

    splits = validate_dataset(str(tmp_path))

    assert tuple(splits["train"].classes) == CLASSES
    assert len(splits["test"]) == len(CLASSES)


def test_validate_dataset_rejects_missing_split_class(tmp_path):
    _make_dataset(tmp_path)
    os.remove(tmp_path / "val" / CLASSES[0] / "sample.png")

    with pytest.raises(ValueError, match="no images for classes"):
        validate_dataset(str(tmp_path))


def test_validate_dataset_rejects_identical_images_across_splits(tmp_path):
    _make_dataset(tmp_path, duplicate_across_splits=True)

    with pytest.raises(ValueError, match="identical image"):
        validate_dataset(str(tmp_path))

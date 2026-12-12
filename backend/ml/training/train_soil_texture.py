#!/usr/bin/env python3
"""Train a soil-texture classifier, separate from the land/fertility model."""

import argparse
import copy
import hashlib
import json
import os
import random
import tempfile
from collections import Counter
from datetime import datetime

import numpy as np
import torch
import torch.nn as nn
from PIL import Image, UnidentifiedImageError
from sklearn.metrics import classification_report, confusion_matrix, f1_score
from torch.utils.data import DataLoader, WeightedRandomSampler
from torchvision import datasets, models, transforms


CLASSES = ("chalky", "clay", "loamy", "peaty", "sandy", "silty")
IMAGE_EXTENSIONS = (".jpg", ".jpeg", ".png", ".bmp", ".webp", ".tif", ".tiff")
BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DEFAULT_DATA_DIR = os.path.join(BASE_DIR, "soil_texture_dataset")
DEFAULT_MODEL_PATH = os.path.join(BASE_DIR, "models", "soil_texture_classifier.pt")
NORMALIZE_MEAN = (0.485, 0.456, 0.406)
NORMALIZE_STD = (0.229, 0.224, 0.225)


def validate_dataset(data_dir):
    """Validate train/val/test class folders and reject corrupt or duplicate files."""
    split_datasets = {}
    hashes_by_split = {}
    for split in ("train", "val", "test"):
        split_dir = os.path.join(data_dir, split)
        if not os.path.isdir(split_dir):
            raise ValueError(f"Missing required split directory: {split_dir}")

        try:
            dataset = datasets.ImageFolder(split_dir)
        except FileNotFoundError as error:
            raise ValueError(
                f"{split} has no images for classes: {error}"
            ) from error
        if tuple(dataset.classes) != CLASSES:
            raise ValueError(
                f"{split} must contain exactly these class folders: {', '.join(CLASSES)}; "
                f"found: {', '.join(dataset.classes) or '(none)'}"
            )

        counts = Counter(dataset.targets)
        missing = [dataset.classes[index] for index in range(len(CLASSES)) if counts[index] == 0]
        if missing:
            raise ValueError(f"{split} has no images for classes: {', '.join(missing)}")

        image_hashes = set()
        for path, _ in dataset.samples:
            if not path.lower().endswith(IMAGE_EXTENSIONS):
                raise ValueError(f"Unsupported image file: {path}")
            try:
                with Image.open(path) as image:
                    image.verify()
            except (OSError, UnidentifiedImageError) as error:
                raise ValueError(f"Unreadable image {path}: {error}") from error
            with open(path, "rb") as image_file:
                image_hashes.add(hashlib.sha256(image_file.read()).hexdigest())

        split_datasets[split] = dataset
        hashes_by_split[split] = image_hashes
        print(f"{split}: {dict((dataset.classes[i], counts[i]) for i in range(len(CLASSES)))}")

    for left, right in (("train", "val"), ("train", "test"), ("val", "test")):
        duplicates = hashes_by_split[left] & hashes_by_split[right]
        if duplicates:
            raise ValueError(
                f"Found {len(duplicates)} identical image(s) in both {left} and {right}; "
                "keep each source image in only one split."
            )
    return split_datasets


def create_model(num_classes, pretrained):
    """Build the ResNet18 architecture used by the backend inference loader."""
    weights = models.ResNet18_Weights.DEFAULT if pretrained else None
    model = models.resnet18(weights=weights)
    model.fc = nn.Linear(model.fc.in_features, num_classes)
    return model


def evaluate(model, loader, device, criterion):
    model.eval()
    total_loss = 0.0
    all_labels = []
    all_predictions = []
    with torch.no_grad():
        for images, labels in loader:
            images = images.to(device)
            labels = labels.to(device)
            logits = model(images)
            total_loss += criterion(logits, labels).item() * labels.size(0)
            all_labels.extend(labels.cpu().tolist())
            all_predictions.extend(logits.argmax(dim=1).cpu().tolist())

    return {
        "loss": total_loss / len(loader.dataset),
        "accuracy": float(np.mean(np.asarray(all_labels) == np.asarray(all_predictions))),
        "macro_f1": float(f1_score(all_labels, all_predictions, average="macro", zero_division=0)),
        "labels": all_labels,
        "predictions": all_predictions,
    }


def train(args):
    random.seed(args.seed)
    np.random.seed(args.seed)
    torch.manual_seed(args.seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(args.seed)

    split_datasets = validate_dataset(args.data_dir)
    class_names = list(split_datasets["train"].classes)
    if class_names != list(CLASSES):
        raise ValueError(f"Unexpected class ordering: {class_names}")

    train_transform = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.RandomHorizontalFlip(),
        transforms.RandomRotation(12),
        transforms.ColorJitter(brightness=0.15, contrast=0.15, saturation=0.12),
        transforms.ToTensor(),
        transforms.Normalize(NORMALIZE_MEAN, NORMALIZE_STD),
    ])
    eval_transform = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize(NORMALIZE_MEAN, NORMALIZE_STD),
    ])
    split_datasets["train"].transform = train_transform
    split_datasets["val"].transform = eval_transform
    split_datasets["test"].transform = eval_transform

    train_targets = split_datasets["train"].targets
    train_counts = np.bincount(train_targets, minlength=len(class_names))
    sample_weights = [1.0 / train_counts[target] for target in train_targets]
    generator = torch.Generator().manual_seed(args.seed)
    train_loader = DataLoader(
        split_datasets["train"],
        batch_size=args.batch_size,
        sampler=WeightedRandomSampler(sample_weights, len(sample_weights), replacement=True),
        num_workers=0,
        generator=generator,
    )
    val_loader = DataLoader(split_datasets["val"], batch_size=args.batch_size, shuffle=False, num_workers=0)
    test_loader = DataLoader(split_datasets["test"], batch_size=args.batch_size, shuffle=False, num_workers=0)

    device = torch.device("cuda" if torch.cuda.is_available() and not args.cpu else "cpu")
    model = create_model(len(class_names), not args.no_pretrained).to(device)
    criterion = nn.CrossEntropyLoss()
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.learning_rate)
    scheduler = torch.optim.lr_scheduler.ReduceLROnPlateau(optimizer, mode="max", patience=2, factor=0.5)

    best_f1 = -1.0
    best_state = None
    epochs_without_improvement = 0
    print(f"Training texture classifier on {device}; classes: {', '.join(class_names)}")
    for epoch in range(args.epochs):
        model.train()
        total_loss = 0.0
        for images, labels in train_loader:
            images = images.to(device)
            labels = labels.to(device)
            optimizer.zero_grad(set_to_none=True)
            loss = criterion(model(images), labels)
            loss.backward()
            optimizer.step()
            total_loss += loss.item() * labels.size(0)

        validation = evaluate(model, val_loader, device, criterion)
        scheduler.step(validation["macro_f1"])
        print(
            f"Epoch {epoch + 1}/{args.epochs}: "
            f"train_loss={total_loss / len(train_loader.dataset):.4f}, "
            f"val_loss={validation['loss']:.4f}, "
            f"val_accuracy={validation['accuracy']:.4f}, "
            f"val_macro_f1={validation['macro_f1']:.4f}"
        )

        if validation["macro_f1"] > best_f1:
            best_f1 = validation["macro_f1"]
            best_state = copy.deepcopy(model.state_dict())
            epochs_without_improvement = 0
        else:
            epochs_without_improvement += 1
            if epochs_without_improvement >= args.patience:
                print("Early stopping: validation macro-F1 did not improve.")
                break

    if best_state is None:
        raise RuntimeError("Training completed without a best validation checkpoint.")

    model.load_state_dict(best_state)
    test_results = evaluate(model, test_loader, device, criterion)
    report = classification_report(
        test_results["labels"],
        test_results["predictions"],
        labels=list(range(len(class_names))),
        target_names=class_names,
        output_dict=True,
        zero_division=0,
    )
    test_results["per_class"] = report
    test_results["confusion_matrix"] = confusion_matrix(
        test_results["labels"],
        test_results["predictions"],
        labels=list(range(len(class_names))),
    ).tolist()
    test_results.pop("labels")
    test_results.pop("predictions")

    checkpoint = {
        "model_state_dict": best_state,
        "class_names": class_names,
        "model_arch": "resnet18",
        "image_size": 224,
        "normalization_mean": NORMALIZE_MEAN,
        "normalization_std": NORMALIZE_STD,
        "validation_macro_f1": best_f1,
        "test_metrics": test_results,
        "trained_at": datetime.now().isoformat(),
    }
    os.makedirs(os.path.dirname(os.path.abspath(args.output)), exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=os.path.dirname(os.path.abspath(args.output)), delete=False) as handle:
        temporary_path = handle.name
    try:
        torch.save(checkpoint, temporary_path)
        os.replace(temporary_path, args.output)
    finally:
        if os.path.exists(temporary_path):
            os.unlink(temporary_path)

    metrics_path = os.path.splitext(args.output)[0] + "_metrics.json"
    with open(metrics_path, "w", encoding="utf-8") as metrics_file:
        json.dump(test_results, metrics_file, indent=2)
    print(f"Test accuracy: {test_results['accuracy']:.4f}; macro-F1: {test_results['macro_f1']:.4f}")
    print(f"Saved texture model: {args.output}")
    print(f"Saved held-out test metrics: {metrics_path}")


def parse_args():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", default=DEFAULT_DATA_DIR, help="Directory containing train/val/test splits")
    parser.add_argument("--output", default=DEFAULT_MODEL_PATH, help="Output checkpoint (does not overwrite soil_classifier.pt)")
    parser.add_argument("--epochs", type=int, default=30)
    parser.add_argument("--batch-size", type=int, default=16)
    parser.add_argument("--learning-rate", type=float, default=1e-4)
    parser.add_argument("--patience", type=int, default=6)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--no-pretrained", action="store_true", help="Do not load ImageNet weights")
    parser.add_argument("--cpu", action="store_true", help="Train on CPU even if CUDA is available")
    args = parser.parse_args()
    if args.epochs < 1 or args.batch_size < 1 or args.patience < 1:
        parser.error("--epochs, --batch-size, and --patience must be positive")
    return args


if __name__ == "__main__":
    train(parse_args())

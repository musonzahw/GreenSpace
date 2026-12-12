import os
import csv
import torch
import torch.nn as nn
import torch.optim as optim
from torchvision import datasets, transforms
from torch.utils.data import DataLoader, random_split
import datetime
import matplotlib.pyplot as plt
import random
import numpy as np
from tqdm import tqdm
from dotenv import load_dotenv
import wandb
import timm
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Image as RLImage, Table, TableStyle

# Load environment variables from .env (must be before wandb.init)
load_dotenv(os.path.join(os.path.dirname(__file__), '..', '..', '.env'))

# Authenticate wandb from .env
wandb_key = os.getenv("WANDB_API_KEY")
if not wandb_key:
    raise EnvironmentError("WANDB_API_KEY not found in .env file. Add it and try again.")
wandb.login(key=wandb_key)

"""
Train a soil classifier using transfer learning (ResNet18) on a custom land classification dataset.
- Includes data augmentation, early stopping, progress bars, and reproducibility.
- Saves best and final models, logs results to CSV, PNG, and Weights & Biases (wandb).

SETUP:
    pip install wandb
    wandb login   (paste your API key from https://wandb.ai/authorize)

WANDB DASHBOARD:
    - Live loss/accuracy curves while training
    - Compare multiple training runs
    - Access from any device at https://wandb.ai
"""

# Set seeds for reproducibility
seed = 42
torch.manual_seed(seed)
np.random.seed(seed)
random.seed(seed)

# Paths
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, '..', '..', 'land classification v2')
MODEL_SAVE_PATH = os.path.join(BASE_DIR, '..', '..', 'models', 'soil_classifier.pt')

# Hyperparameters
CONFIG = {
    'batch_size': 32,
    'epochs': 50,
    'img_size': 224,
    'patience': 8,
    'learning_rate': 1e-4,
    'model_arch': 'efficientnet_b0',
    'optimizer': 'adam',
    'seed': seed,
    'data_dir': DATA_DIR,
}

# ── Initialise wandb run ──────────────────────────────────────────────────────
wandb.init(
    project="greenspace-soil-classifier",
    name=f"resnet18_{datetime.datetime.now().strftime('%Y%m%d_%H%M%S')}",
    config=CONFIG,
    notes="Transfer learning on barren / semi-vegetative / suspected-fertile",
    tags=["resnet18", "transfer-learning", "soil-classification"]
)
config = wandb.config
# ─────────────────────────────────────────────────────────────────────────────

# Data transforms with augmentation
transform = transforms.Compose([
    transforms.Resize((config.img_size, config.img_size)),
    transforms.RandomHorizontalFlip(),
    transforms.RandomVerticalFlip(p=0.2),
    transforms.RandomRotation(15),
    transforms.ColorJitter(brightness=0.3, contrast=0.3, saturation=0.2),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
])

val_transform = transforms.Compose([
    transforms.Resize((config.img_size, config.img_size)),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
])

try:
    if not os.path.exists(DATA_DIR) or not os.listdir(DATA_DIR):
        raise FileNotFoundError(f"Data directory '{DATA_DIR}' is missing or empty.")

    # ── Auto-merge verified field samples before loading dataset ─────────────
    # Copies any user-verified samples from soil_training_data/samples.csv
    # into the training dataset so the model learns from real-world corrections.
    try:
        import sys
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        from prepare_training_data import load_verified_samples, copy_sample_to_dataset, SAMPLES_CSV
        verified = load_verified_samples(SAMPLES_CSV)
        if verified:
            print(f"\n[TRAIN] Auto-merging {len(verified)} verified field sample(s) into dataset...")
            merged = sum(1 for s in verified if copy_sample_to_dataset(s, DATA_DIR))
            print(f"[TRAIN] Merged {merged} new sample(s). Continuing with training.\n")
        else:
            print("[TRAIN] No verified field samples to merge — using base dataset only.")
    except Exception as merge_err:
        print(f"[TRAIN] Warning: field sample merge skipped ({merge_err})")
    # ─────────────────────────────────────────────────────────────────────────


    # Load dataset — use train/ split if available, else split manually
    # Use val/ as train and test/ as val since train/ is empty
    train_dir = os.path.join(DATA_DIR, 'val')
    val_dir   = os.path.join(DATA_DIR, 'test')

    if os.path.exists(train_dir) and os.path.exists(val_dir):
        train_ds = datasets.ImageFolder(train_dir, transform=transform)
        val_ds   = datasets.ImageFolder(val_dir,   transform=val_transform)
        class_names = train_ds.classes
        print(f"Using pre-split train/val directories")
    else:
        dataset     = datasets.ImageFolder(DATA_DIR, transform=transform)
        class_names = dataset.classes
        train_size  = int(0.8 * len(dataset))
        val_size    = len(dataset) - train_size
        train_ds, val_ds = random_split(dataset, [train_size, val_size])
        print(f"Auto-split 80/20 from single directory")

    num_classes = len(class_names)
    print(f"Classes ({num_classes}): {class_names}")

    # Log class distribution to wandb
    class_counts = {}
    if hasattr(train_ds, 'targets'):
        for idx, name in enumerate(class_names):
            count = train_ds.targets.count(idx)
            class_counts[f'train_count_{name}'] = count
            print(f"  {name}: {count} images")
    wandb.config.update({'class_names': class_names, 'num_classes': num_classes})
    if class_counts:
        wandb.log(class_counts)

    # ── Weighted sampler to fix class imbalance ───────────────────────────────
    # Gives underrepresented classes equal chance each epoch
    # Removes the root cause of the color-override hack
    if hasattr(train_ds, 'dataset'):
        # random_split subset — get targets from underlying dataset
        train_targets = [train_ds.dataset.targets[i] for i in train_ds.indices]
    else:
        train_targets = train_ds.targets

    class_counts  = np.bincount(train_targets)
    class_weights = 1.0 / class_counts
    sample_weights = [class_weights[t] for t in train_targets]
    sampler = torch.utils.data.WeightedRandomSampler(
        weights=sample_weights,
        num_samples=len(sample_weights),
        replacement=True
    )
    print(f"Class counts in train: { {class_names[i]: int(class_counts[i]) for i in range(len(class_names))} }")
    print(f"Class weights:         { {class_names[i]: round(float(class_weights[i]), 4) for i in range(len(class_names))} }")
    wandb.config.update({'class_counts': {class_names[i]: int(class_counts[i]) for i in range(len(class_names))}})
    # ─────────────────────────────────────────────────────────────────────────

    # sampler and shuffle=True are mutually exclusive — use sampler only
    train_loader = DataLoader(train_ds, batch_size=config.batch_size, sampler=sampler, num_workers=0)
    val_loader   = DataLoader(val_ds,   batch_size=config.batch_size, shuffle=False,   num_workers=0)
    model = timm.create_model('efficientnet_b0', pretrained=True, num_classes=num_classes)
    wandb.config.update({'model_arch': 'efficientnet_b0'})

    device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
    print(f"Using device: {device}")
    model = model.to(device)

    # Watch model with wandb — logs gradients and parameters
    wandb.watch(model, log='all', log_freq=10)

    # Weighted loss — penalises misclassifying rare classes more heavily
    loss_weights = torch.tensor(class_weights, dtype=torch.float).to(device)
    criterion = nn.CrossEntropyLoss(weight=loss_weights)
    optimizer = optim.Adam(model.parameters(), lr=config.learning_rate)

    # Learning rate scheduler
    scheduler = torch.optim.lr_scheduler.ReduceLROnPlateau(
        optimizer, mode='min', factor=0.5, patience=3
    )

    results           = []
    best_val_acc      = 0.0
    best_epoch        = 0
    epochs_no_improve = 0
    best_model_state  = None

    print(f"\n{'='*50}")
    print(f"Starting training — watch live at https://wandb.ai")
    print(f"{'='*50}\n")

    for epoch in range(config.epochs):

        # ── Training phase ────────────────────────────────────────────────────
        model.train()
        running_loss = 0.0
        for images, labels in tqdm(train_loader, desc=f"Epoch {epoch+1}/{config.epochs} [Train]"):
            images, labels = images.to(device), labels.to(device)
            optimizer.zero_grad()
            outputs = model(images)
            loss    = criterion(outputs, labels)
            loss.backward()
            optimizer.step()
            running_loss += loss.item() * images.size(0)

        epoch_loss = running_loss / len(train_loader.dataset)

        # ── Validation phase ──────────────────────────────────────────────────
        model.eval()
        correct  = 0
        total    = 0
        val_loss = 0.0

        # Per-class tracking
        class_correct = [0] * num_classes
        class_total   = [0] * num_classes

        with torch.no_grad():
            for images, labels in tqdm(val_loader, desc=f"Epoch {epoch+1}/{config.epochs} [Val]", leave=False):
                images, labels = images.to(device), labels.to(device)
                outputs        = model(images)
                loss           = criterion(outputs, labels)
                val_loss      += loss.item() * images.size(0)
                _, preds       = torch.max(outputs, 1)
                correct       += (preds == labels).sum().item()
                total         += labels.size(0)

                # Per-class accuracy
                for label, pred in zip(labels, preds):
                    class_correct[label.item()] += (pred == label).item()
                    class_total[label.item()]   += 1

        val_acc  = correct / total
        val_loss = val_loss / len(val_loader.dataset)
        current_lr = optimizer.param_groups[0]['lr']

        print(f"Epoch {epoch+1:02d} | Train Loss: {epoch_loss:.4f} | Val Loss: {val_loss:.4f} | Val Acc: {val_acc:.4f} | LR: {current_lr:.6f}")

        # ── Log everything to wandb ───────────────────────────────────────────
        log_dict = {
            'epoch':          epoch + 1,
            'train_loss':     epoch_loss,
            'val_loss':       val_loss,
            'val_accuracy':   val_acc,
            'learning_rate':  current_lr,
        }

        # Per-class accuracy
        for i, name in enumerate(class_names):
            if class_total[i] > 0:
                per_class_acc = class_correct[i] / class_total[i]
                log_dict[f'val_acc_{name}'] = per_class_acc
                print(f"   {name}: {per_class_acc:.4f}")

        wandb.log(log_dict)
        # ─────────────────────────────────────────────────────────────────────

        results.append({
            'epoch':        epoch + 1,
            'train_loss':   epoch_loss,
            'val_accuracy': val_acc,
            'val_loss':     val_loss
        })

        # Step LR scheduler
        scheduler.step(val_loss)

        # Early stopping and checkpointing
        if val_acc > best_val_acc:
            best_val_acc     = val_acc
            best_epoch       = epoch + 1
            best_model_state = model.state_dict()
            epochs_no_improve = 0

            timestamp       = datetime.datetime.now().strftime('%Y%m%d_%H%M%S')
            versioned_path  = os.path.join(
                BASE_DIR, '..', '..', 'models',
                f'soil_classifier_{best_val_acc:.3f}_epoch{best_epoch}_{timestamp}.pt'
            )
            torch.save({'model_state_dict': best_model_state, 'class_names': class_names}, versioned_path)
            print(f"  ✅ Best model saved (val_acc={best_val_acc:.4f})")

            # Save best model as wandb artifact
            artifact = wandb.Artifact(
                name=f'soil-classifier-best',
                type='model',
                description=f'Best model at epoch {best_epoch}, val_acc={best_val_acc:.4f}'
            )
            artifact.add_file(versioned_path)
            wandb.log_artifact(artifact)

        else:
            epochs_no_improve += 1
            print(f"  No improvement ({epochs_no_improve}/{config.patience})")

        if epochs_no_improve >= config.patience:
            print(f"\nEarly stopping triggered at epoch {epoch+1}")
            wandb.log({'early_stop_epoch': epoch + 1})
            break

    # ── Save final model ──────────────────────────────────────────────────────
    torch.save({'model_state_dict': model.state_dict(), 'class_names': class_names}, MODEL_SAVE_PATH)
    print(f"\nFinal model saved to {MODEL_SAVE_PATH}")

    # ── Save CSV ──────────────────────────────────────────────────────────────
    csv_path = os.path.join(BASE_DIR, '..', '..', 'training_results.csv')
    with open(csv_path, 'w', newline='') as csvfile:
        writer = csv.DictWriter(csvfile, fieldnames=['epoch', 'train_loss', 'val_accuracy', 'val_loss'])
        writer.writeheader()
        writer.writerows(results)
    print(f"Training results saved to {csv_path}")

    # ── Local matplotlib plot (backup) ────────────────────────────────────────
    epochs_     = [r['epoch']        for r in results]
    train_losses= [r['train_loss']   for r in results]
    val_accs    = [r['val_accuracy'] for r in results]
    val_losses  = [r['val_loss']     for r in results]

    plt.figure(figsize=(12, 5))

    plt.subplot(1, 2, 1)
    plt.plot(epochs_, train_losses, label='Train Loss', color='blue',  marker='o')
    plt.plot(epochs_, val_losses,   label='Val Loss',   color='red',   marker='s')
    plt.xlabel('Epoch')
    plt.ylabel('Loss')
    plt.title('Loss Curves')
    plt.legend()
    plt.grid(True)

    plt.subplot(1, 2, 2)
    plt.plot(epochs_, val_accs, label='Val Accuracy', color='green', marker='x')
    plt.xlabel('Epoch')
    plt.ylabel('Accuracy')
    plt.title('Validation Accuracy')
    plt.legend()
    plt.grid(True)

    plt.tight_layout()
    plot_path = os.path.join(BASE_DIR, 'training_plot.png')
    plt.savefig(plot_path)
    plt.close()
    print(f"Training plot saved to {plot_path}")

    # Log final plot to wandb
    wandb.log({'training_curves': wandb.Image(plot_path)})

    # ── Generate PDF report ───────────────────────────────────────────────────
    pdf_path = os.path.join(BASE_DIR, f'training_report_{datetime.datetime.now().strftime("%Y%m%d_%H%M%S")}.pdf')
    doc = SimpleDocTemplate(pdf_path, pagesize=A4)
    styles = getSampleStyleSheet()
    story = []

    # Title
    story.append(Paragraph("Greenspace Soil Classifier — Training Report", styles['Title']))
    story.append(Spacer(1, 12))

    # Summary table
    summary_data = [
        ['Metric', 'Value'],
        ['Model', 'EfficientNet-B0'],
        ['Classes', ', '.join(class_names)],
        ['Total Epochs Run', str(len(results))],
        ['Best Epoch', str(best_epoch)],
        ['Best Val Accuracy', f'{best_val_acc:.4f} ({best_val_acc*100:.1f}%)'],
        ['Final Train Loss', f'{results[-1]["train_loss"]:.4f}'],
        ['Final Val Loss', f'{results[-1]["val_loss"]:.4f}'],
        ['Training Date', datetime.datetime.now().strftime('%Y-%m-%d %H:%M')],
        ['Device', str(device)],
    ]
    t = Table(summary_data, colWidths=[200, 250])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.darkgreen),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.lightgrey]),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
        ('PADDING', (0, 0), (-1, -1), 6),
    ]))
    story.append(t)
    story.append(Spacer(1, 20))

    # Training curves image
    if os.path.exists(plot_path):
        story.append(Paragraph("Training Curves", styles['Heading2']))
        story.append(RLImage(plot_path, width=450, height=200))
        story.append(Spacer(1, 12))

    # Epoch-by-epoch results table
    story.append(Paragraph("Epoch Results", styles['Heading2']))
    epoch_data = [['Epoch', 'Train Loss', 'Val Loss', 'Val Accuracy']]
    for r in results:
        epoch_data.append([
            str(r['epoch']),
            f"{r['train_loss']:.4f}",
            f"{r['val_loss']:.4f}",
            f"{r['val_accuracy']*100:.1f}%"
        ])
    et = Table(epoch_data, colWidths=[80, 120, 120, 130])
    et.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.darkgreen),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.lightgrey]),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
        ('PADDING', (0, 0), (-1, -1), 5),
        ('ALIGN', (1, 0), (-1, -1), 'CENTER'),
    ]))
    story.append(et)

    doc.build(story)
    print(f"\nPDF report saved to: {pdf_path}")
    wandb.log({'training_report': wandb.Html(f'<a href="{pdf_path}">Download PDF Report</a>')})
    # ─────────────────────────────────────────────────────────────────────────

    # ── Final summary ─────────────────────────────────────────────────────────
    wandb.summary['best_val_accuracy'] = best_val_acc
    wandb.summary['best_epoch']        = best_epoch
    wandb.summary['total_epochs']      = len(results)
    wandb.summary['final_train_loss']  = results[-1]['train_loss']
    wandb.summary['final_val_loss']    = results[-1]['val_loss']

    print(f"\n{'='*50}")
    print(f"Training complete!")
    print(f"Best val accuracy: {best_val_acc:.4f} at epoch {best_epoch}")
    print(f"View full run at: https://wandb.ai")
    print(f"{'='*50}")

    wandb.finish()

except Exception as e:
    import traceback
    print(f"Error during training: {e}")
    traceback.print_exc()
    wandb.finish(exit_code=1)

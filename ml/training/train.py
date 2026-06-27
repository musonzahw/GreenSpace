import os
import csv
import torch
import torch.nn as nn
import torch.optim as optim
from torchvision import datasets, transforms, models
from torch.utils.data import DataLoader, random_split
import datetime
import matplotlib.pyplot as plt
import random
import numpy as np
from tqdm import tqdm

"""
Train a soil classifier using transfer learning (ResNet18) on a custom land classification dataset.
- Includes data augmentation, early stopping, progress bars, and reproducibility.
- Saves best and final models, logs results to CSV and PNG.
"""

# Set seeds for reproducibility
seed = 42
torch.manual_seed(seed)
np.random.seed(seed)
random.seed(seed)

# Paths
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, 'land classification v2')
MODEL_SAVE_PATH = os.path.join(BASE_DIR, 'soil_classifier.pt')
BATCH_SIZE = 32
EPOCHS = 50
IMG_SIZE = 224
PATIENCE = 5  # Early stopping patience

# Data transforms with augmentation
transform = transforms.Compose([
    transforms.Resize((IMG_SIZE, IMG_SIZE)),
    transforms.RandomHorizontalFlip(),
    transforms.RandomRotation(10),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
])

try:
    if not os.path.exists(DATA_DIR) or not os.listdir(DATA_DIR):
        raise FileNotFoundError(f"Data directory '{DATA_DIR}' is missing or empty.")
    dataset = datasets.ImageFolder(DATA_DIR, transform=transform)
    class_names = dataset.classes
    num_classes = len(class_names)

    #saka this particular functions helps to split the dataset into 80% traning and 20% validations
    #random sampling is applied and this means that immages will be validated randomly for better accuracy
    train_size = int(0.8 * len(dataset))
    val_size = len(dataset) - train_size
    train_ds, val_ds = random_split(dataset, [train_size, val_size])
    #next the  training and validation is perfomed thru a Dataloader class
    #so the data loader now then shuffles data each epoch
    #validatin loader doesnt shuffle, it only validates data sent by the train loader
    train_loader = DataLoader(train_ds, batch_size=BATCH_SIZE, shuffle=True)
    val_loader = DataLoader(val_ds, batch_size=BATCH_SIZE)

    # pretrained res18 model is then loaded
    #a fully connected fc is tghen replaced by my soil classes to match info in my dataset
    #transfer learning saves training time and usually improves performance, especially since my dataset is not huge
    model = models.resnet18(pretrained=True)
    model.fc = nn.Linear(model.fc.in_features, num_classes)

    #now pytorch is now set up to use gpu or cpu and then the model is saved to the local machine
    device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
    print(f"Using device: {device}")
    model = model.to(device)

    #crossEntropylOss() now enables multiple image classsification ie barren, semi-vegetative and suspected-fertile
    #optimiser adam with lr=1e-4 for fine tuning the model
    criterion = nn.CrossEntropyLoss()
    optimizer = optim.Adam(model.parameters(), lr=1e-4)

    #now the results of the training is then stored that involes training loss, accuracy and epochs where the best results were achieved
    #Keeps track of the best validation accuracy seen so far.
    #Saves the epoch number where that happened
    # Stores the model weights (state_dict) from that epoch.
    results = []
    best_val_acc = 0.0
    best_val_loss = float('inf')
    best_epoch = 0
    epochs_no_improve = 0
    best_model_state = None

    #training phase now begins and is cycled in loops
    #Standard forward → loss → backward → optimizer step.
     #Tracks average training loss per epoch.
     #TRAINING LOGGING IS ALSO RECORDED
    for epoch in range(EPOCHS):
        model.train()
        running_loss = 0.0
        for images, labels in tqdm(train_loader, desc=f"Epoch {epoch+1}/{EPOCHS} [Train]"):
            images, labels = images.to(device), labels.to(device)
            optimizer.zero_grad()
            outputs = model(images)
            loss = criterion(outputs, labels)
            loss.backward()
            optimizer.step()
            running_loss += loss.item() * images.size(0)
        epoch_loss = running_loss / len(train_loader.dataset)
        print(f"Epoch {epoch+1}/{EPOCHS} - Training loss: {epoch_loss:.4f}")

        # Validation phase
        model.eval()
        correct = 0
        total = 0
        val_loss = 0.0
        with torch.no_grad():
            for images, labels in tqdm(val_loader, desc=f"Epoch {epoch+1}/{EPOCHS} [Val]", leave=False):
                images, labels = images.to(device), labels.to(device)
                outputs = model(images)
                loss = criterion(outputs, labels)
                val_loss += loss.item() * images.size(0)
                _, preds = torch.max(outputs, 1)
                correct += (preds == labels).sum().item()
                total += labels.size(0)
        val_acc = correct / total
        val_loss = val_loss / len(val_loader.dataset)
        print(f"Validation accuracy: {val_acc:.4f} | Validation loss: {val_loss:.4f}")
        results.append({'epoch': epoch+1, 'train_loss': epoch_loss, 'val_accuracy': val_acc, 'val_loss': val_loss})

        # Early stopping and checkpointing (based on accuracy)
        if val_acc > best_val_acc:
            best_val_acc = val_acc
            best_epoch = epoch+1
            best_model_state = model.state_dict()
            epochs_no_improve = 0
            # Save best model with versioning
            timestamp = datetime.datetime.now().strftime('%Y%m%d_%H%M%S')
            versioned_path = os.path.join(BASE_DIR, f'soil_classifier_{best_val_acc:.3f}_epoch{best_epoch}_{timestamp}.pt')
            torch.save({'model_state_dict': best_model_state, 'class_names': class_names}, versioned_path)
            print(f"Best model saved to {versioned_path}")
        else:
            epochs_no_improve += 1
        if epochs_no_improve >= PATIENCE:
            print(f"Early stopping at epoch {epoch+1}")
            break

    # Save final model and class names
    torch.save({'model_state_dict': model.state_dict(), 'class_names': class_names}, MODEL_SAVE_PATH)
    print(f"Final model saved to {MODEL_SAVE_PATH}")

    # Save training results to CSV
    csv_path = os.path.join(BASE_DIR, 'training_results.csv')
    with open(csv_path, 'w', newline='') as csvfile:
        writer = csv.DictWriter(csvfile, fieldnames=['epoch', 'train_loss', 'val_accuracy', 'val_loss'])
        writer.writeheader()
        for row in results:
            writer.writerow(row)
    print(f"Training results saved to {csv_path}")

    # --- Training Visualization ---
    epochs_ = [r['epoch'] for r in results]
    train_losses = [r['train_loss'] for r in results]
    val_accuracies = [r['val_accuracy'] for r in results]
    val_losses = [r['val_loss'] for r in results]
    plt.figure(figsize=(10,5))
    plt.plot(epochs_, train_losses, label='Train Loss', color='blue', marker='o')
    plt.plot(epochs_, val_accuracies, label='Val Accuracy', color='green', marker='x')
    plt.plot(epochs_, val_losses, label='Val Loss', color='red', marker='s')
    plt.xlabel('Epoch')
    plt.ylabel('Loss / Accuracy')
    plt.title('Training Loss, Validation Loss & Validation Accuracy')
    plt.legend()
    plt.grid(True)
    plot_path = os.path.join(BASE_DIR, 'training_plot.png')
    plt.savefig(plot_path)
    plt.close()
    print(f"Training plot saved to {plot_path}")

except Exception as e:
    import traceback
    print(f"Error during training: {e}")
    traceback.print_exc()

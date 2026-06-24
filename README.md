# Greenspace Backend

This is the backend service for the Greenspace application, handling API requests, machine learning models, and data processing.

## Project Structure

```
backend/
├── api/                   # API routes and application code
│   ├── routes/            # Route handlers
│   │   └── auth/          # Authentication routes
│   │       └── reset_password.py
│   └── app.py             # Main FastAPI application
├── ml/                    # Machine learning components
│   ├── models/            # Pretrained models
│   │   └── yolov5s.pt
│   ├── training/          # Training scripts
│   │   └── batch_land_analysis.py
│   └── utils/             # ML utilities
│       ├── download_haar_models.py
│       └── download_haarcascade.py
├── notebooks/             # Jupyter notebooks for analysis
│   └── TrainModelWithSupabase.ipynb
├── scripts/               # Utility scripts
│   └── list_normalized_folders.py
└── tests/                 # Test files
```

## Prerequisites

- Python 3.8+
- pip (Python package manager)
- Git

## Setup

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd greenspace/backend
   ```

2. **Create a virtual environment** (recommended)
   ```bash
   # On Windows
   python -m venv venv
   .\venv\Scripts\activate
   
   # On macOS/Linux
   python3 -m venv venv
   source venv/bin/activate
   ```

3. **Install dependencies**
   ```bash
   pip install -r requirements.txt
   ```

4. **Set up environment variables**
   - Copy `.env.example` to `.env`
   - Update the variables in `.env` with your configuration

## Running the Application

```bash
# Start the development server
uvicorn api.app:app --reload
```

The API will be available at `http://localhost:8000`

## API Documentation

Once the server is running, you can access:
- Interactive API docs: `http://localhost:8000/docs`
- Alternative API docs: `http://localhost:8000/redoc`

## Development

### Code Style
- Follow [PEP 8](https://www.python.org/dev/peps/pep-0008/) guidelines
- Use type hints where possible
- Format code with Black before committing

### Testing
Run tests with:
```bash
pytest
```

## Deployment

For production deployment, consider using:
- Gunicorn with Uvicorn workers
- Environment variables for configuration
- Proper logging and monitoring

## License

[Your License Here]

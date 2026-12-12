from fastapi import FastAPI, Request, APIRouter
from fastapi.middleware.cors import CORSMiddleware
import os
from dotenv import load_dotenv
import logging

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("chatbot_api")

# Load environment variables from .env file
load_dotenv()

# Load OpenAI API key from environment variable
api_key = os.getenv("OPENAI_API_KEY")
if api_key:
    logger.info(f"Loaded OpenAI API key: {api_key[:8]}...{'*' * (len(api_key) - 12)}...{api_key[-4:]}")
else:
    logger.error("OPENAI_API_KEY not found in environment variables!")

# Import OpenAI v1.x client
try:
    from openai import OpenAI
    client = OpenAI(api_key=api_key)
except ImportError as e:
    logger.error(f"Failed to import OpenAI v1.x: {e}")
    client = None

# Create FastAPI app
app = FastAPI()

# Allow CORS for your frontend (adjust origins for production)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Create a router for chatbot endpoints
router = APIRouter()

@router.post("/chatbot")
async def chatbot(request: Request):
    data = await request.json()
    user_message = data.get("message", "")
    logger.info(f"Received message: {user_message}")
    if not user_message:
        logger.warning("No message provided in request.")
        return {"response": "Please enter a question."}
    if not client:
        logger.error("OpenAI client is not initialized.")
        return {"response": "OpenAI client is not available on the server."}
    try:
        logger.debug("About to call OpenAI API...")
        response = client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=[
                {"role": "system", "content": "You are a helpful assistant for the Greenspace App. Answer user questions about the app, scan sharing, events, and forum features."},
                {"role": "user", "content": user_message}
            ],
            max_tokens=200,
            temperature=0.7,
        )
        answer = response.choices[0].message.content
        logger.info(f"OpenAI response: {answer}")
        return {"response": answer}
    except Exception as e:
        logger.error(f"OpenAI API error: {e}", exc_info=True)
        return {"response": "Sorry, there was an error processing your request."}

# Include the router in the app
app.include_router(router)

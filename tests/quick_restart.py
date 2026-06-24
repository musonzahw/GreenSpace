#!/usr/bin/env python3
"""
Quick backend restart utility
"""

import os
import subprocess
import time
import sys

def main():
    print("🔄 Quick Backend Restart")
    print("=" * 40)
    
    # Step 1: Kill all Python processes
    print("🛑 Killing Python processes...")
    try:
        subprocess.run(['taskkill', '/f', '/im', 'python.exe'], 
                      capture_output=True, check=True)
        print("✅ Python processes killed")
    except subprocess.CalledProcessError:
        print("⚠️ No Python processes to kill")
    
    # Step 2: Wait
    print("⏳ Waiting 2 seconds...")
    time.sleep(2)
    
    # Step 3: Change to backend directory
    backend_dir = os.path.dirname(os.path.abspath(__file__))
    os.chdir(backend_dir)
    print(f"📁 Directory: {backend_dir}")
    
    # Step 4: Start backend
    print("🚀 Starting backend...")
    print("=" * 40)
    
    try:
        subprocess.run([sys.executable, 'app.py'])
    except KeyboardInterrupt:
        print("\n🛑 Backend stopped")

if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""
Test visualization system to ensure images are being generated and accessible
"""

import os
import requests
import json
from datetime import datetime

def test_visualization_system():
    """Test the visualization system"""
    print("🧪 Testing Visualization System...")
    
    # Test 1: Check if visualizations folder exists and has images
    viz_dir = "visualizations"
    if os.path.exists(viz_dir):
        viz_files = [f for f in os.listdir(viz_dir) if f.endswith(('.jpg', '.jpeg', '.png'))]
        print(f"✅ Found {len(viz_files)} visualization images")
        
        if viz_files:
            print(f"   Recent images: {viz_files[-5:]}")
        else:
            print("   No visualization images found")
    else:
        print("❌ Visualizations folder does not exist")
        return False
    
    # Test 2: Check if backend is serving visualizations
    backend_url = "http://10.11.16.118:8080"  # Update with your backend URL
    
    try:
        # Test a recent visualization
        if viz_files:
            test_image = viz_files[-1]
            test_url = f"{backend_url}/visualizations/{test_image}"
            
            print(f"🔍 Testing visualization URL: {test_url}")
            
            response = requests.get(test_url, timeout=10)
            if response.status_code == 200:
                print(f"✅ Visualization accessible: {test_image}")
                print(f"   Image size: {len(response.content)} bytes")
            else:
                print(f"❌ Visualization not accessible: {response.status_code}")
                return False
        else:
            print("⚠️ No visualizations to test")
    
    except requests.exceptions.ConnectionError:
        print("❌ Cannot connect to backend")
        return False
    except Exception as e:
        print(f"❌ Error testing visualization: {e}")
        return False
    
    # Test 3: Check if API returns visualization URLs
    try:
        api_url = f"{backend_url}/"
        response = requests.get(api_url, timeout=5)
        
        if response.status_code == 200:
            print("✅ Backend API is accessible")
        else:
            print(f"❌ Backend API not accessible: {response.status_code}")
            return False
            
    except Exception as e:
        print(f"❌ Error testing API: {e}")
        return False
    
    return True

def check_env_file():
    """Check if .env file has correct BACKEND_URL"""
    env_file = ".env"
    
    if os.path.exists(env_file):
        print(f"📁 Found .env file")
        
        with open(env_file, 'r') as f:
            content = f.read()
            
        if "BACKEND_URL" in content:
            print("✅ BACKEND_URL found in .env")
            
            # Extract and show the URL
            for line in content.split('\n'):
                if line.startswith('BACKEND_URL='):
                    url = line.split('=', 1)[1].strip()
                    print(f"   Backend URL: {url}")
                    return url
        else:
            print("❌ BACKEND_URL not found in .env")
            return None
    else:
        print("❌ .env file not found")
        return None

def main():
    """Main test function"""
    print("🔧 Visualization System Test")
    print("=" * 40)
    
    # Check .env file
    backend_url = check_env_file()
    
    # Test visualization system
    viz_works = test_visualization_system()
    
    print("\n" + "=" * 40)
    print("📊 Test Summary:")
    
    if viz_works:
        print("✅ Visualization system is working!")
        print("🌱 Frontend should be able to display images")
        
        if backend_url:
            print(f"🔗 Backend URL: {backend_url}")
            print("📱 Make sure frontend is using the same URL")
        
        print("\n🎯 If images still don't show:")
        print("   1. Check frontend .env file")
        print("   2. Restart frontend app")
        print("   3. Check network connectivity")
        print("   4. Verify image URLs in browser")
    else:
        print("❌ Visualization system needs attention")
        print("🔧 Check backend logs and image generation")

if __name__ == "__main__":
    main()

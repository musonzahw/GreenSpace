#!/usr/bin/env python3
"""
Test the full flow from CNN to color fix to final result
"""

import sys
import os
import numpy as np
import requests
import json
import base64
from io import BytesIO
from PIL import Image
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

def create_test_image(color_tuple):
    """Create a test image with specific color"""
    img = Image.new('RGB', (640, 480), color_tuple)
    buffer = BytesIO()
    img.save(buffer, format='JPEG')
    img_str = base64.b64encode(buffer.getvalue()).decode()
    return img_str

def test_backend_api():
    """Test the full backend API flow"""
    print("🔧 Testing Full Backend API Flow...")
    
    # Test with brown/red soil color
    test_color = (150, 80, 60)  # Rich brown-red
    
    try:
        # Create test image
        img_data = create_test_image(test_color)
        
        # Prepare API request
        url = "http://10.11.16.120:8080/analyze"
        payload = {
            "image": f"data:image/jpeg;base64,{img_data}",
            "multi_layer_analysis": True
        }
        
        print(f"🎯 Testing with RGB{test_color} (Brown/Red Soil)")
        print(f"📤 Sending request to API...")
        
        # Make API call
        response = requests.post(url, json=payload, timeout=30)
        
        if response.status_code == 200:
            result = response.json()
            
            print(f"✅ API Response Received")
            print(f"📊 Results:")
            print(f"   CNN Label: {result.get('cnn_soil_pred_label', 'Unknown')}")
            print(f"   CNN Confidence: {result.get('cnn_soil_pred_prob', 0):.3f}")
            print(f"   Fertility: {result.get('fertility', 'Unknown')}")
            print(f"   Recommendation: {result.get('recommendation', 'Unknown')}")
            
            # Check if color fix was applied
            if result.get('cnn_soil_pred_label') == 'suspected fertile':
                print(f"   🎉 COLOR FIX APPLIED! Barren -> Suspected Fertile")
            else:
                print(f"   ❌ Color fix NOT applied. Still showing: {result.get('cnn_soil_pred_label')}")
            
            # Check multi-layer analysis
            if 'multi_layer_analysis' in result:
                mla = result['multi_layer_analysis']
                print(f"   🌱 Multi-Layer Analysis:")
                print(f"     Layers: {mla.get('num_layers', 0)}")
                if 'scanning_depth' in mla:
                    depth = mla['scanning_depth']
                    print(f"     Depth: {depth.get('depth_centimeters', 0):.0f}cm ({depth.get('depth_category', 'Unknown')})")
            
            return True
            
        else:
            print(f"❌ API Error: {response.status_code}")
            print(f"Response: {response.text}")
            return False
            
    except requests.exceptions.ConnectionError:
        print("❌ Cannot connect to backend API. Is the backend running?")
        print("   Start backend with: python app.py")
        return False
    except Exception as e:
        print(f"❌ Test failed: {e}")
        return False

def test_color_fix_directly():
    """Test color fix directly to ensure it works"""
    print("\n🎨 Testing Color Fix Directly...")
    
    try:
        from color_based_classification_fix import apply_color_based_fix
        
        # Test with brown/red color
        cnn_label = "barren"
        cnn_confidence = 0.85
        img_np = np.full((480, 640, 3), (150, 80, 60), dtype=np.uint8)
        
        print(f"   Input: {cnn_label} (confidence: {cnn_confidence})")
        
        # Apply fix
        corrected_label, corrected_confidence = apply_color_based_fix(
            cnn_label, cnn_confidence, img_np
        )
        
        print(f"   Output: {corrected_label} (confidence: {corrected_confidence})")
        
        if corrected_label != cnn_label:
            print(f"   ✅ Color fix working!")
            return True
        else:
            print(f"   ❌ Color fix not working")
            return False
            
    except Exception as e:
        print(f"❌ Direct test failed: {e}")
        return False

def main():
    """Run all tests"""
    print("🧪 Full Flow Test")
    print("=" * 50)
    
    # Test color fix directly
    color_fix_works = test_color_fix_directly()
    
    # Test full API flow
    api_works = test_backend_api()
    
    print("\n" + "=" * 50)
    print("📊 Test Summary:")
    print(f"   Color Fix: {'✅ Working' if color_fix_works else '❌ Not Working'}")
    print(f"   API Flow: {'✅ Working' if api_works else '❌ Not Working'}")
    
    if color_fix_works and not api_works:
        print("\n🔧 Troubleshooting:")
        print("   1. Make sure backend is restarted after adding color fix")
        print("   2. Check backend console for color fix messages")
        print("   3. Verify no errors in color fix integration")
    
    return color_fix_works and api_works

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)

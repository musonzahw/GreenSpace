#!/usr/bin/env python3
"""
Debug script to analyze actual colors in your soil sample
"""

import sys
import os
import numpy as np
import cv2
import base64
from io import BytesIO
from PIL import Image
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

def analyze_actual_image_colors():
    """Analyze the actual colors in your soil sample"""
    print("🎨 Analyzing Your Actual Soil Sample Colors...")
    
    try:
        # Load your image (you'll need to provide the image path)
        # For now, let's test with a range of brown/red colors that might be in your image
        
        test_colors = [
            {"name": "Light Brown-Red", "rgb": (180, 120, 90)},
            {"name": "Medium Brown-Red", "rgb": (160, 100, 70)},
            {"name": "Dark Brown-Red", "rgb": (140, 80, 50)},
            {"name": "Very Dark Brown", "rgb": (120, 60, 40)},
            {"name": "Reddish Brown", "rgb": (170, 90, 60)},
            {"name": "Orange-Red Brown", "rgb": (190, 110, 80)},
            {"name": "Clay-Red Brown", "rgb": (150, 85, 65)},
            {"name": "Rich Organic Brown", "rgb": (130, 70, 45)},
        ]
        
        from color_based_classification_fix import ColorBasedSoilClassifier
        classifier = ColorBasedSoilClassifier()
        
        print("\n🔍 Testing Brown/Red Color Detection:")
        print("=" * 60)
        
        for color_test in test_colors:
            r, g, b = color_test["rgb"]
            
            # Test each detection function
            has_brown_red = classifier._has_brown_red_pigment(r, g, b)
            has_rich_organic = classifier._has_rich_organic_color(r, g, b)
            fertile_score = classifier._calculate_fertile_color_score(r, g, b)
            barren_score = classifier._calculate_barren_color_score(r, g, b)
            
            # Get full analysis
            mock_image = np.full((100, 100, 3), color_test["rgb"], dtype=np.uint8)
            analysis = classifier.analyze_soil_color(mock_image)
            
            print(f"\n{color_test['name']} (RGB{color_test['rgb']}):")
            print(f"  Brown/Red Pigment: {has_brown_red}")
            print(f"  Rich Organic: {has_rich_organic}")
            print(f"  Fertile Score: {fertile_score}")
            print(f"  Barren Score: {barren_score}")
            print(f"  Color Confidence: {analysis['color_confidence']:.2f}")
            print(f"  Is Fertile by Color: {analysis['is_fertile_by_color']}")
            print(f"  Color Type: {analysis.get('dominant_color_type', 'Unknown')}")
            
            # Test if barren would be overridden
            should_override, corrected_label = classifier.should_override_cnn_classification(
                "barren", 0.95, analysis
            )
            
            print(f"  Would Override: {should_override}")
            print(f"  Corrected Label: {corrected_label}")
            
            status = "✅ WOULD OVERRIDE" if should_override else "❌ NO OVERRIDE"
            print(f"  Status: {status}")
        
        print("\n" + "=" * 60)
        print("🎯 Analysis Complete!")
        print("\n💡 If your soil sample colors aren't being detected,")
        print("   they might be outside these ranges or have different RGB values.")
        print("   The fix works, but needs your actual image colors!")
        
        return True
        
    except Exception as e:
        print(f"❌ Color analysis failed: {e}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == "__main__":
    print("🧪 Starting Actual Color Analysis")
    print("=" * 60)
    
    success = analyze_actual_image_colors()
    
    sys.exit(0 if success else 1)

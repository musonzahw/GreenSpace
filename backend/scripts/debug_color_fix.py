#!/usr/bin/env python3
"""
Debug script to test color-based fix with actual soil sample colors
"""

import sys
import os
import numpy as np
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

def test_brown_red_soil_fix():
    """Test the color-based fix with brown/red soil colors"""
    print("🔍 Debugging Brown/Red Soil Fix...")
    
    try:
        from color_based_classification_fix import apply_color_based_fix, ColorBasedSoilClassifier
        
        # Test with actual brown/red soil colors (like your image)
        test_scenarios = [
            {
                "name": "Rich Brown-Red (Your Soil Sample)",
                "cnn_label": "barren",
                "cnn_confidence": 0.85,
                "avg_color": (150, 80, 60),  # Rich brown-red from your image
                "image_size": (480, 640, 3)
            },
            {
                "name": "Dark Red-Brown",
                "cnn_label": "barren",
                "cnn_confidence": 0.90,
                "avg_color": (140, 70, 50),  # Darker red-brown
                "image_size": (480, 640, 3)
            },
            {
                "name": "Medium Brown with Red Tones",
                "cnn_label": "barren",
                "cnn_confidence": 0.75,
                "avg_color": (130, 85, 65),  # Medium brown
                "image_size": (480, 640, 3)
            }
        ]
        
        for scenario in test_scenarios:
            print(f"\n🎯 Testing: {scenario['name']}")
            print(f"   CNN: {scenario['cnn_label']} (confidence: {scenario['cnn_confidence']})")
            print(f"   Color: RGB{scenario['avg_color']}")
            
            # Create mock image with the test color
            mock_image = np.full(scenario['image_size'], scenario['avg_color'], dtype=np.uint8)
            
            # Test color analysis first
            classifier = ColorBasedSoilClassifier()
            color_analysis = classifier.analyze_soil_color(mock_image)
            
            print(f"   Color Analysis:")
            print(f"     Fertile by color: {color_analysis['is_fertile_by_color']}")
            print(f"     Color confidence: {color_analysis['color_confidence']:.2f}")
            print(f"     Has brown/red pigment: {color_analysis['has_brown_red_pigment']}")
            print(f"     Has rich organic color: {color_analysis['has_rich_organic_color']}")
            print(f"     Dominant color type: {color_analysis['dominant_color_type']}")
            
            # Test the full fix
            corrected_label, corrected_confidence = apply_color_based_fix(
                scenario['cnn_label'], 
                scenario['cnn_confidence'], 
                mock_image
            )
            
            print(f"   Results:")
            print(f"     Original: {scenario['cnn_label']}")
            print(f"     Corrected: {corrected_label}")
            print(f"     Confidence: {corrected_confidence:.2f}")
            
            if corrected_label != scenario['cnn_label']:
                print(f"     ✅ OVERRIDE APPLIED!")
            else:
                print(f"     ❌ No override applied")
        
        return True
        
    except Exception as e:
        print(f"❌ Debug test failed: {e}")
        import traceback
        traceback.print_exc()
        return False

def test_integration():
    """Test the integration with app.py"""
    print("\n🔧 Testing Integration...")
    
    try:
        # Simulate the app.py integration
        from color_based_classification_fix import apply_color_based_fix
        
        # Test the exact flow from app.py
        cnn_soil_pred_label = "barren"
        cnn_confident = 0.85
        img_np = np.full((480, 640, 3), (150, 80, 60), dtype=np.uint8)
        green_mask = None
        
        print(f"   Before fix: {cnn_soil_pred_label} (confidence: {cnn_confident})")
        
        # Apply color-based classification fix
        try:
            corrected_label, corrected_confidence = apply_color_based_fix(
                cnn_soil_pred_label, cnn_confident, img_np, green_mask
            )
            
            # Update labels if correction was made
            if corrected_label != cnn_soil_pred_label:
                cnn_soil_pred_label = corrected_label
                cnn_confident = corrected_confidence
                normalized_label = corrected_label.lower().replace(' ', '_')
                print(f"   After fix: {cnn_soil_pred_label} (confidence: {cnn_confident})")
                print(f"   Normalized: {normalized_label}")
                print(f"   ✅ Integration working!")
            else:
                print(f"   ❌ No correction applied in integration")
                
        except Exception as e:
            print(f"   ❌ Integration failed: {e}")
        
        return True
        
    except Exception as e:
        print(f"❌ Integration test failed: {e}")
        return False

if __name__ == "__main__":
    print("🧪 Starting Color Fix Debug")
    print("=" * 50)
    
    test_brown_red_soil_fix()
    test_integration()
    
    print("\n" + "=" * 50)
    print("🔍 Debug complete!")

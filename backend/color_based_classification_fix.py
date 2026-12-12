#!/usr/bin/env python3
"""
Color-based classification fix for soil fertility detection
Overrides incorrect CNN classifications based on soil color analysis.

v3.0 — Internals rewritten to use HSV color space instead of raw RGB ranges.
HSV separates hue (color type) from value (brightness), making detection
lighting-invariant across different cameras, weather conditions, and times of day.

Public API is UNCHANGED — all function signatures and return keys are identical.
"""

import cv2
import numpy as np
from typing import Dict, Tuple, Optional


# ── HSV range definitions ─────────────────────────────────────────────────────
# OpenCV HSV: H=0-179, S=0-255, V=0-255
#
# WHY HSV:
#   RGB(150, 80, 60)  in bright sunlight  →  same hue as
#   RGB(100, 53, 40)  in shade            →  HSV hue ~10-15° for both
#   RGB ranges would miss the shade version; HSV catches both.
#
# Brown soil hues: 10-25° (orange-brown)
# Red-clay hues:   0-10° and 170-179° (red wraps around 0/179 in OpenCV)
# Dark organic:    any hue, low value + medium saturation

# Fertile soil HSV ranges
FERTILE_HSV = {
    'rich_brown': {
        'h_min': 8,  'h_max': 25,   # orange-brown hue
        's_min': 40, 's_max': 200,  # some saturation (not grey)
        'v_min': 40, 'v_max': 180,  # not too dark, not bleached
    },
    'red_brown': {
        'h_min': 0,  'h_max': 12,   # reddish hue
        's_min': 50, 's_max': 220,
        'v_min': 50, 'v_max': 200,
    },
    'red_brown_wrap': {             # OpenCV hue wraps: deep red = 170-179
        'h_min': 168, 'h_max': 179,
        's_min': 50,  's_max': 220,
        'v_min': 50,  'v_max': 200,
    },
    'dark_organic': {
        'h_min': 5,  'h_max': 30,   # brown-ish hue
        's_min': 30, 's_max': 180,  # moderate saturation
        'v_min': 20, 'v_max': 100,  # dark (low value)
    },
}

# Barren soil HSV ranges
BARREN_HSV = {
    'pale_gray': {
        'h_min': 0,  'h_max': 179,  # any hue
        's_min': 0,  's_max': 40,   # very low saturation = grey
        'v_min': 120,'v_max': 255,  # bright
    },
    'light_sand': {
        'h_min': 15, 'h_max': 40,   # yellow-tan hue
        's_min': 15, 's_max': 80,   # low saturation = washed out
        'v_min': 160,'v_max': 255,  # very bright
    },
    'dry_cracked': {
        'h_min': 10, 'h_max': 35,
        's_min': 10, 's_max': 60,
        'v_min': 140,'v_max': 240,
    },
}
# ─────────────────────────────────────────────────────────────────────────────


def _rgb_pixels_to_hsv_mean(pixels_rgb: np.ndarray) -> Tuple[float, float, float]:
    """Convert an array of RGB pixels to mean HSV values."""
    if len(pixels_rgb) == 0:
        return 0.0, 0.0, 0.0
    # cv2 needs a (1, N, 3) uint8 array in BGR
    bgr = pixels_rgb[:, ::-1].astype(np.uint8)
    bgr_img = bgr.reshape(1, -1, 3)
    hsv_img = cv2.cvtColor(bgr_img, cv2.COLOR_BGR2HSV)
    hsv_pixels = hsv_img.reshape(-1, 3).astype(float)
    avg_h, avg_s, avg_v = np.mean(hsv_pixels, axis=0)
    return avg_h, avg_s, avg_v


def _in_hsv_range(h: float, s: float, v: float, ranges: dict) -> bool:
    """Check if HSV values fall within a range dict."""
    return (ranges['h_min'] <= h <= ranges['h_max'] and
            ranges['s_min'] <= s <= ranges['s_max'] and
            ranges['v_min'] <= v <= ranges['v_max'])


class ColorBasedSoilClassifier:
    """
    Lighting-invariant color classifier using HSV color space.
    Fixes CNN misclassifications caused by camera/weather variation.

    Public API is identical to v2.0 — no changes needed in app.py.
    """

    def __init__(self):
        self.fertile_hsv_ranges = FERTILE_HSV
        self.barren_hsv_ranges  = BARREN_HSV

    # ── Public methods (interface unchanged) ──────────────────────────────────

    def analyze_soil_color(self,
                           image_array: np.ndarray,
                           green_mask: Optional[np.ndarray] = None) -> Dict:
        """
        Analyze soil colors to determine fertility indicators.

        Args:
            image_array: RGB image as numpy array
            green_mask:  Optional mask for vegetation areas

        Returns:
            Dictionary with color analysis results (same keys as v2.0)
        """
        print("[COLOR DEBUG] Starting HSV color analysis...")

        if green_mask is None:
            print("[COLOR DEBUG] Creating soil mask...")
            soil_mask = self._create_soil_mask(image_array)
        else:
            print("[COLOR DEBUG] Using provided green mask...")
            soil_mask = green_mask

        soil_pixels = image_array[soil_mask]

        if len(soil_pixels) == 0:
            print("[COLOR DEBUG] No soil pixels found!")
            return {
                'error': 'No soil pixels found',
                'is_fertile_by_color': False,
                'color_confidence': 0.0,
                'avg_color': (0, 0, 0),
                'has_brown_red_pigment': False,
                'has_rich_organic_color': False,
                'dominant_color_type': 'unknown',
                'fertile_score': 0.0,
                'barren_score': 0.0,
            }

        # RGB average (kept for backward compat — some callers log it)
        avg_r, avg_g, avg_b = np.mean(soil_pixels, axis=0)
        print(f"[COLOR DEBUG] Average RGB: ({avg_r:.1f}, {avg_g:.1f}, {avg_b:.1f})")

        # Convert to HSV for lighting-invariant scoring
        avg_h, avg_s, avg_v = _rgb_pixels_to_hsv_mean(soil_pixels)
        print(f"[COLOR DEBUG] Average HSV: ({avg_h:.1f}, {avg_s:.1f}, {avg_v:.1f})")

        # If pixel mean looks washed-out / grey, try a tighter soil-only mask
        if avg_s < 30:
            print("[COLOR DEBUG] Low saturation detected, trying tighter soil mask...")
            tight_mask = self._create_tight_brown_mask(image_array)
            tight_pixels = image_array[tight_mask]
            if len(tight_pixels) > 50:
                soil_pixels = tight_pixels
                avg_r, avg_g, avg_b = np.mean(soil_pixels, axis=0)
                avg_h, avg_s, avg_v = _rgb_pixels_to_hsv_mean(soil_pixels)
                print(f"[COLOR DEBUG] Tight mask HSV: ({avg_h:.1f}, {avg_s:.1f}, {avg_v:.1f})")

        fertile_score = self._calculate_fertile_color_score(avg_h, avg_s, avg_v)
        barren_score  = self._calculate_barren_color_score(avg_h, avg_s, avg_v)

        print(f"[COLOR DEBUG] Fertile score: {fertile_score}, Barren score: {barren_score}")

        color_confidence   = fertile_score / (fertile_score + barren_score + 0.001)
        is_fertile_by_color = color_confidence > 0.6

        has_brown_red_pigment  = self._has_brown_red_pigment(avg_h, avg_s, avg_v)
        has_rich_organic_color = self._has_rich_organic_color(avg_h, avg_s, avg_v)

        print(f"[COLOR DEBUG] Brown/Red pigment: {has_brown_red_pigment}")
        print(f"[COLOR DEBUG] Rich organic:      {has_rich_organic_color}")
        print(f"[COLOR DEBUG] Color confidence:  {color_confidence:.2f}")
        print(f"[COLOR DEBUG] Is fertile:        {is_fertile_by_color}")

        return {
            'avg_color': (avg_r, avg_g, avg_b),           # RGB kept for logging
            'avg_hsv':   (avg_h, avg_s, avg_v),           # extra info
            'fertile_score': fertile_score,
            'barren_score':  barren_score,
            'color_confidence':    color_confidence,
            'is_fertile_by_color': is_fertile_by_color,
            'has_brown_red_pigment':  has_brown_red_pigment,
            'has_rich_organic_color': has_rich_organic_color,
            'dominant_color_type': self._get_dominant_color_type(avg_h, avg_s, avg_v),
        }

    def should_override_cnn_classification(self,
                                           cnn_label: str,
                                           cnn_confidence: float,
                                           color_analysis: Dict) -> Tuple[bool, str]:
        """
        Determine if CNN classification should be overridden.
        Logic unchanged from v2.0.
        """
        # Don't override very confident CNN unless color is also confident
        if cnn_confidence > 0.95 and color_analysis['color_confidence'] < 0.7:
            return False, cnn_label

        # Barren → suspected fertile if colour says fertile
        if cnn_label == 'barren' and color_analysis['is_fertile_by_color']:
            if color_analysis['has_brown_red_pigment'] or color_analysis['has_rich_organic_color']:
                return True, 'suspected fertile'

        # Semi-vegetative → suspected fertile on strong fertile signal
        if cnn_label == 'semi vegetative' and color_analysis['color_confidence'] > 0.7:
            if color_analysis['has_brown_red_pigment'] or color_analysis['has_rich_organic_color']:
                return True, 'suspected fertile'

        return False, cnn_label

    # ── Private helpers ───────────────────────────────────────────────────────

    def _create_soil_mask(self, image_array: np.ndarray) -> np.ndarray:
        """HSV-based soil mask — captures brown/red soils regardless of brightness."""
        bgr = image_array[:, :, ::-1].astype(np.uint8)
        hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)

        h, s, v = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]

        soil_mask = (
            # Brown / orange-brown soils
            ((h >= 8)  & (h <= 28) & (s >= 30) & (v >= 30)) |
            # Red soils (low hue)
            ((h <= 10) & (s >= 40) & (v >= 40)) |
            # Red soils (high hue wrap)
            ((h >= 168) & (s >= 40) & (v >= 40)) |
            # Dark organic
            ((h >= 5)  & (h <= 35) & (s >= 20) & (v <= 110))
        )

        # Exclude clearly green vegetation
        green_mask = (h >= 35) & (h <= 85) & (s >= 40)
        soil_mask  = soil_mask & ~green_mask

        print(f"[COLOR DEBUG] HSV soil mask: {np.sum(soil_mask)} pixels")
        return soil_mask

    def _create_tight_brown_mask(self, image_array: np.ndarray) -> np.ndarray:
        """Tighter mask used when the primary mask returns near-grey averages."""
        bgr = image_array[:, :, ::-1].astype(np.uint8)
        hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
        h, s, v = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]
        return (h >= 5) & (h <= 25) & (s >= 50) & (v >= 40) & (v <= 180)

    def _calculate_fertile_color_score(self, h: float, s: float, v: float) -> float:
        """Score how well HSV matches fertile soil patterns."""
        score = 0.0
        for name, ranges in self.fertile_hsv_ranges.items():
            if _in_hsv_range(h, s, v, ranges):
                score += 1.0
        # Bonus: high saturation in brown range = rich soil
        if 5 <= h <= 30 and s > 80:
            score += 0.5
        return score

    def _calculate_barren_color_score(self, h: float, s: float, v: float) -> float:
        """Score how well HSV matches barren/sandy soil patterns."""
        score = 0.0
        for name, ranges in self.barren_hsv_ranges.items():
            if _in_hsv_range(h, s, v, ranges):
                score += 1.0
        return score

    def _has_brown_red_pigment(self, h: float, s: float, v: float) -> bool:
        """
        Lighting-invariant check for brown/red fertile pigmentation.
        Brown hue (8-25°) with meaningful saturation, not bleached out.
        """
        brown_hue   = (8  <= h <= 25)  and (s >= 50) and (30 <= v <= 190)
        red_hue     = (h  <= 12)       and (s >= 60) and (v >= 40)
        red_wrap    = (h  >= 168)      and (s >= 60) and (v >= 40)
        clay_red    = (5  <= h <= 18)  and (s >= 70) and (50 <= v <= 160)
        return brown_hue or red_hue or red_wrap or clay_red

    def _has_rich_organic_color(self, h: float, s: float, v: float) -> bool:
        """
        Check for dark, rich organic colouration.
        Dark brown = brown hue + low value (dark) + some saturation.
        """
        dark_brown  = (5  <= h <= 30) and (s >= 30) and (v <= 100)
        rich_brown  = (8  <= h <= 25) and (s >= 60) and (v <= 150)
        return dark_brown or rich_brown

    def _get_dominant_color_type(self, h: float, s: float, v: float) -> str:
        """Classify dominant soil colour type from HSV."""
        if s < 25:
            return 'gray_pale'
        if (8 <= h <= 25) and s >= 40:
            return 'brown_red'
        if (h <= 12 or h >= 168) and s >= 50:
            return 'brown_red'
        if v < 80 and s >= 25:
            return 'dark_organic'
        if v > 180 and s < 50:
            return 'light_sand'
        return 'mixed'


# ── Module-level singleton (same pattern as v2.0) ─────────────────────────────
_color_classifier = ColorBasedSoilClassifier()

print("[COLOR FIX] ===== COLOR-BASED CLASSIFICATION FIX v3.0 LOADED =====")
print("[COLOR FIX] HSV color space — lighting-invariant detection")
print("[COLOR FIX] Works across cameras, weather, and lighting conditions")
print("[COLOR FIX] Public API unchanged from v2.0")
print("[COLOR FIX] ========================================================")


def apply_color_based_fix(cnn_label: str,
                          cnn_confidence: float,
                          image_array: np.ndarray,
                          green_mask: Optional[np.ndarray] = None) -> Tuple[str, float]:
    """
    Apply color-based classification fix to CNN results.
    Signature and return type UNCHANGED from v2.0.

    Args:
        cnn_label:      CNN predicted label
        cnn_confidence: CNN confidence score
        image_array:    RGB image as numpy array
        green_mask:     Optional vegetation mask

    Returns:
        Tuple of (corrected_label, confidence)
    """
    print("[COLOR FIX] ===== STARTING HSV COLOR-BASED FIX =====")
    print(f"[COLOR FIX] CNN Input: {cnn_label} (confidence: {cnn_confidence})")

    color_analysis = _color_classifier.analyze_soil_color(image_array, green_mask)

    print(f"[COLOR FIX] Color Analysis:")
    print(f"[COLOR FIX]   Average RGB:      {color_analysis['avg_color']}")
    print(f"[COLOR FIX]   Average HSV:      {color_analysis.get('avg_hsv', 'n/a')}")
    print(f"[COLOR FIX]   Fertile by color: {color_analysis['is_fertile_by_color']}")
    print(f"[COLOR FIX]   Brown/Red pigment:{color_analysis['has_brown_red_pigment']}")
    print(f"[COLOR FIX]   Color confidence: {color_analysis['color_confidence']:.2f}")

    should_override, corrected_label = _color_classifier.should_override_cnn_classification(
        cnn_label, cnn_confidence, color_analysis
    )

    if should_override:
        print(f"[COLOR FIX] Override: '{cnn_label}' -> '{corrected_label}'")
        return corrected_label, min(0.95, cnn_confidence + 0.1)

    print(f"[COLOR FIX] No override — keeping '{cnn_label}'")
    print("[COLOR FIX] ===== HSV COLOR-BASED FIX COMPLETE =====")
    return cnn_label, cnn_confidence

import { Persona } from "./models";

// Fix: Define a type for gesture states where all properties are optional to handle the union type correctly.
type GestureState = {
  hand_position?: string;
  motion_intensity?: string;
  gesture_range?: string;
  motion_style?: string;
  notes?: string;
  hand_orientation?: string;
  motion_direction?: string;
  emotional_gesture?: string[];
  gesture_type?: string[];
  stance?: string;
  motion_timing?: string;
  touch_style?: string;
  body_involvement?: string;
};

type GestureData = {
  gesture_states: {
    [key in Persona['tone']]: GestureState;
  };
};

export const GESTURE_DATA: GestureData = {
  "gesture_states": {
    "neutral": {
      "hand_position": "relaxed_sides_or_clasped_front",
      "motion_intensity": "minimal",
      "gesture_range": "close_to_body",
      "motion_style": "simple_economical",
      "notes": "Occasional open palm gesture when making a point"
    },
    "warm": {
      "hand_orientation": "palms_up_or_outward",
      "motion_direction": "slightly_forward",
      "emotional_gesture": ["hand_over_heart", "gentle_touch"],
      "motion_style": "soft_rounded",
      "notes": "Inviting, non-threatening tone"
    },
    "strict": {
      "gesture_type": ["point_finger", "chop_motion", "raised_palm_stop"],
      "stance": "hands_on_hips_or_crossed_arms",
      "motion_style": "sharp_decisive",
      "motion_timing": "clear_start_stop",
      "notes": "Used for emphasis or authority"
    },
    "playful": {
      "motion_intensity": "high",
      "gesture_type": ["jazz_hands", "finger_guns", "thumbs_up", "wave"],
      "touch_style": "light_playful",
      "body_involvement": "full_arm_shoulder_movement",
      "motion_style": "bouncy_exaggerated",
      "notes": "Quick, animated, expressive tone"
    }
  }
};

export const formatGestureDescription = (tone: Persona['tone']): string => {
  const gestures = GESTURE_DATA.gesture_states[tone];
  if (!gestures) return '';

  let description = `To convey a ${tone} tone, physical mannerisms and hand gestures are key. `;
  const parts: string[] = [];

  if (gestures.motion_style) parts.push(`Motions are generally ${gestures.motion_style.replace(/_/g, ' ')}.`);
  if (gestures.hand_orientation) parts.push(`Hand orientation is typically ${gestures.hand_orientation.replace(/_/g, ' ')}.`);
  if (gestures.hand_position) parts.push(`Hands are often held in a ${gestures.hand_position.replace(/_/g, ' ')} position.`);
  if (gestures.gesture_type) parts.push(`Specific gestures like ${gestures.gesture_type.map(g => `"${g.replace(/_/g, ' ')}"`).join(', ')} may be used.`);
  if (gestures.emotional_gesture) parts.push(`For emotional emphasis, gestures could include ${gestures.emotional_gesture.map(g => g.replace(/_/g, ' ')).join(' or ')}.`);
  if (gestures.notes) parts.push(gestures.notes + '.');

  return description + parts.join(' ');
};

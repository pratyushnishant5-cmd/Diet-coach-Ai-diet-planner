import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

export async function generateDietPlan(userProfile: any) {
  const prompt = `Generate a personalized daily meal plan for a ${userProfile.age} year old ${userProfile.gender} with a goal to ${userProfile.goal}. 
  Diet preference: ${userProfile.dietPreference}. 
  Daily budget: ₹${userProfile.budget}.
  Include breakfast, lunch, snacks, and dinner. 
  Provide nutritional breakdown (calories, protein, carbs, fats).`;

  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          meals: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING, description: "Breakfast, Lunch, etc." },
                name: { type: Type.STRING },
                description: { type: Type.STRING },
                calories: { type: Type.NUMBER },
                protein: { type: Type.NUMBER },
                carbs: { type: Type.NUMBER },
                fats: { type: Type.NUMBER }
              },
              required: ["type", "name", "calories"]
            }
          },
          totalNutrition: {
            type: Type.OBJECT,
            properties: {
              calories: { type: Type.NUMBER },
              protein: { type: Type.NUMBER },
              carbs: { type: Type.NUMBER },
              fats: { type: Type.NUMBER }
            }
          }
        },
        required: ["meals", "totalNutrition"]
      }
    }
  });

  return JSON.parse(response.text);
}

export async function generateWorkoutPlan(userProfile: any, level: 'beginner' | 'intermediate' | 'advanced') {
  const prompt = `Generate a ${level} workout routine for a user with the goal: ${userProfile.goal}. 
  Include exercises with sets, reps, and rest time.`;

  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          workoutName: { type: Type.STRING },
          exercises: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                description: { type: Type.STRING },
                sets: { type: Type.NUMBER },
                reps: { type: Type.STRING },
                rest: { type: Type.STRING },
                instructions: { type: Type.STRING }
              },
              required: ["name", "sets", "reps"]
            }
          }
        },
        required: ["workoutName", "exercises"]
      }
    }
  });

  return JSON.parse(response.text);
}

export async function verifyPaymentScreenshot(base64Image: string, amount: number) {
  const prompt = `Analyze this image. Is it a valid UPI/bank payment successful screenshot for the amount of ₹${amount}? 
  Look for:
  1. "Successful" or "Completed" status.
  2. The amount ₹${amount}.
  3. A recent date (March 2026).
  
  Return a JSON object with "isValid" (boolean) and "reason" (string).`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: [
      { text: prompt },
      {
        inlineData: {
          mimeType: "image/jpeg",
          data: base64Image
        }
      }
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          isValid: { type: Type.BOOLEAN },
          reason: { type: Type.STRING }
        },
        required: ["isValid", "reason"]
      }
    }
  });

  return JSON.parse(response.text);
}

export async function generateGroceryList(dietPlan: any) {
  const prompt = `Based on this diet plan: ${JSON.stringify(dietPlan)}, generate a weekly grocery shopping list.`;

  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                quantity: { type: Type.STRING },
                category: { type: Type.STRING }
              },
              required: ["name", "quantity"]
            }
          }
        },
        required: ["items"]
      }
    }
  });

  return JSON.parse(response.text);
}

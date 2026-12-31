import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSessionContext } from "@/modules/auth/auth";
import { handleApiError } from "@/lib/api/response";
import { answerRestaurantQuestion } from "@/modules/ai/intelligence";

const querySchema = z.object({ prompt: z.string().min(2).max(500) });

export async function POST(req: Request) {
  try {
    const ctx = await requireSessionContext("ai:read");
    const { prompt } = querySchema.parse(await req.json());
    const result = await answerRestaurantQuestion(ctx, prompt);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}

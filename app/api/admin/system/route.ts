import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/server/admin-auth';
import { DEFAULT_FROM_EMAIL, DEFAULT_SYSTEM_FROM_EMAIL } from '@/lib/services/email';
import { CREDIT_PACKS, MONTHLY_PLANS, MIN_CUSTOM_CREDITS, MAX_CUSTOM_CREDITS, EXTRA_CUSTOM_CREDIT_CENTS } from '@/lib/credit-pricing';

export async function GET(req: NextRequest) {
  try {
    const auth = await verifyAdminRequest(req);
    if (!auth.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const hasGeminiKey = !!process.env.GEMINI_API_KEY;
    const hasVertexKey2 = !!process.env.VERTEX_API_KEY_2;
    const hasOpenRouterKey = !!process.env.OPENROUTER_API_KEY;
    const hasResendKey = !!process.env.RESEND_API_KEY;
    const hasSupabaseUrl = !!process.env.NEXT_PUBLIC_SUPABASE_URL;
    const hasSupabaseAnon = !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const resendFromEmail = DEFAULT_FROM_EMAIL;

    // Test Gemini / Vertex / OpenRouter connectivity without exposing keys
    let geminiStatus = hasGeminiKey || hasOpenRouterKey ? 'unknown' : 'unconfigured';
    if (hasGeminiKey) {
      try {
        const gRes = await fetch(
          `https://aiplatform.googleapis.com/v1/publishers/google/models/gemini-3.1-flash-lite:countTokens`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': process.env.GEMINI_API_KEY!,
            },
            body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'ping' }] }] }),
            signal: AbortSignal.timeout(4000),
          }
        );
        geminiStatus = gRes.ok ? 'connected' : 'error';
      } catch {
        geminiStatus = 'unreachable';
      }
    }
    let openRouterStatus = hasOpenRouterKey ? 'unknown' : 'unconfigured';
    if (hasOpenRouterKey) {
      try {
        const orRes = await fetch('https://openrouter.ai/api/v1/key', {
          headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY!}` },
          signal: AbortSignal.timeout(4000),
        });
        openRouterStatus = orRes.ok ? 'connected' : 'error';
        if (geminiStatus !== 'connected' && orRes.ok) {
          geminiStatus = 'connected';
        }
      } catch {
        openRouterStatus = 'unreachable';
      }
    }

    // Test Supabase connectivity
    let supabaseStatus = hasSupabaseUrl && hasSupabaseAnon ? 'unknown' : 'unconfigured';
    if (hasSupabaseUrl && hasSupabaseAnon) {
      try {
        const sRes = await fetch(
          `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/nail_sets?select=id&limit=1`,
          {
            headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
            signal: AbortSignal.timeout(4000),
          }
        );
        supabaseStatus = sRes.ok ? 'connected' : 'error';
      } catch {
        supabaseStatus = 'unreachable';
      }
    }

    return NextResponse.json({
      success: true,
      system: {
        nodeEnv: process.env.NODE_ENV || 'development',
        timestamp: new Date().toISOString(),
        pricing: {
          currency: 'USD',
          monthlyPlans: MONTHLY_PLANS,
          creditPacks: CREDIT_PACKS,
          customPack: { minCredits: MIN_CUSTOM_CREDITS, maxCredits: MAX_CUSTOM_CREDITS, additionalCreditCents: EXTRA_CUSTOM_CREDIT_CENTS },
          freeSignupCredits: 3,
        },
        services: {
          geminiVision: {
            configured: hasGeminiKey || hasOpenRouterKey,
            status: geminiStatus,
            model: 'google-gemini-3.1-flash-lite / 3.8-flash',
          },
          vertexSecondary: {
            configured: hasVertexKey2,
          },
          openRouter: {
            configured: hasOpenRouterKey,
            status: openRouterStatus,
          },
          supabaseDb: {
            configured: hasSupabaseUrl && hasSupabaseAnon,
            status: supabaseStatus,
            url: process.env.NEXT_PUBLIC_SUPABASE_URL,
          },
          resendEmail: {
            configured: hasResendKey,
            sender: resendFromEmail,
            systemSender: DEFAULT_SYSTEM_FROM_EMAIL,
          },
        },
      },
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return NextResponse.json(
      { error: 'Failed to inspect system health' },
      { status: 500 }
    );
  }
}

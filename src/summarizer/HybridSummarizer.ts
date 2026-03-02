import { API_KEYS } from '../config/keys';
import LocalEngine from './LocalEngine';

type Provider = 'google' | 'groq' | 'openrouter';

interface ProviderState {
    key: string;
    url: string;
    limit: number;
    used: number;
    lastReset: number;
}

export interface SummaryResult {
    summary: string;
    outline: string;
    source: string;
}

class HybridSummarizer {
    private providers: Record<Provider, ProviderState> = {
        google: {
            key: API_KEYS.google,
            url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent',
            limit: 1500,
            used: 0,
            lastReset: Date.now(),
        },
        groq: {
            key: API_KEYS.groq,
            url: 'https://api.groq.com/openai/v1/chat/completions',
            limit: 1000,
            used: 0,
            lastReset: Date.now(),
        },
        openrouter: {
            key: API_KEYS.openrouter,
            url: 'https://openrouter.ai/api/v1/chat/completions',
            limit: 500,
            used: 0,
            lastReset: Date.now(),
        },
    };

    private cache = new Map<string, { summary: string, outline: string }>();
    private currentProvider: Provider = 'google';

    private getPrompt(text: string): string {
        return `You are an expert meeting analyst. Analyze the transcript below and produce TWO parts: a structured Summary and a detailed Outline.

Follow this exact format with the tags:

[SUMMARY]
## 📋 Meeting Summary
(1-2 paragraph overview)

### 🗣️ Participants
(Participants if mentioned)

### ✅ Key Decisions & Action Items
- **[Owner]**: Decision/Action
[/SUMMARY]

[OUTLINE]
### 📍 Topic Name (Approx Time)
Brief description of what was discussed here.
- sub-point
- sub-point

### 📍 Next Topic Name (Approx Time)
...
[/OUTLINE]

**Rules:**
- Use only info from the transcript.
- Format the transcript timestamps [MM:SS] into the topic headings.
- Keep the summary professional.

**Transcript:**
\`\`\`
${text}
\`\`\``;
    }

    async summarize(text: string): Promise<SummaryResult> {
        if (!text?.trim()) return { summary: '', outline: '', source: 'none' };

        const cacheKey = this.simpleHash(text);
        if (this.cache.has(cacheKey)) {
            const cached = this.cache.get(cacheKey)!;
            return { summary: cached.summary, outline: cached.outline, source: 'cache' };
        }

        const StorageService = require('../services/StorageService').default;
        const settings = await StorageService.getSettings();

        const order: Provider[] = ['google', 'groq', 'openrouter'];

        for (const provider of order) {
            this.currentProvider = provider;
            const result = await this.tryOnline(text);
            if (result) {
                this.cache.set(cacheKey, { summary: result.summary, outline: result.outline });
                // Auto-expiry after 24h
                setTimeout(() => this.cache.delete(cacheKey), 86400000);
                return result;
            }
        }

        // All online providers failed or exhausted → local fallback
        console.log('HybridSummarizer: All online providers failed. Checking for local LLM...');

        try {
            const StorageService = require('../services/StorageService').default;
            const settings = await StorageService.getSettings();
            if (settings.modelPath) {
                console.log('HybridSummarizer: Using local LLM with model:', settings.modelPath);
                const MediaPipeService = require('../services/MediaPipeService').default;

                await MediaPipeService.initialize(settings.modelPath);
                const rawResult = await MediaPipeService.generateResponse(this.getPrompt(text));

                if (rawResult) {
                    const parsed = this.parseResponse(rawResult);
                    return { ...parsed, source: 'local (mediapipe)' };
                }
            }
        } catch (llmErr) {
            console.error('HybridSummarizer: Local LLM failed, falling back to statistical:', llmErr);
        }

        console.log('HybridSummarizer: Falling back to statistical TextRank.');
        const localSummary = LocalEngine.summarize(text);
        return {
            summary: localSummary,
            outline: "### 🗒️ Meeting Highlights\n- Statistical summary generated offline.",
            source: 'local (offline)'
        };
    }

    private parseResponse(raw: string): { summary: string, outline: string } {
        let summary = '';
        let outline = '';

        const summaryMatch = raw.match(/\[SUMMARY\]([\s\S]*?)\[\/SUMMARY\]/i);
        const outlineMatch = raw.match(/\[OUTLINE\]([\s\S]*?)\[\/OUTLINE\]/i);

        if (summaryMatch) summary = summaryMatch[1].trim();
        if (outlineMatch) outline = outlineMatch[1].trim();

        // Fallback if tags were ignored by AI
        if (!summary && !outline) {
            summary = raw;
            outline = "No structured outline provided.";
        }

        return { summary, outline };
    }

    private async tryOnline(text: string): Promise<SummaryResult | null> {
        const p = this.providers[this.currentProvider];

        if (Date.now() - p.lastReset > 86400000) {
            p.used = 0;
            p.lastReset = Date.now();
        }

        if (p.used >= p.limit) {
            return null;
        }

        const prompt = this.getPrompt(text);

        try {
            let rawResponse = '';

            if (this.currentProvider === 'google') {
                const res = await fetch(`${p.url}?key=${p.key}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{ parts: [{ text: prompt }] }],
                    }),
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data?.error?.message || 'Google API error');
                rawResponse = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

            } else if (this.currentProvider === 'groq') {
                const res = await fetch(p.url, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${p.key}`,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        model: 'llama-3.3-70b-versatile',
                        messages: [{ role: 'user', content: prompt }],
                    }),
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data?.error?.message || 'Groq API error');
                rawResponse = data.choices?.[0]?.message?.content || '';

            } else {
                // openrouter
                const res = await fetch(p.url, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${p.key}`,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        model: 'openai/gpt-3.5-turbo',
                        messages: [{ role: 'user', content: prompt }],
                    }),
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data?.error?.message || 'OpenRouter API error');
                rawResponse = data.choices?.[0]?.message?.content || '';
            }

            if (!rawResponse.trim()) throw new Error('Empty response from provider');

            p.used++;
            const { summary, outline } = this.parseResponse(rawResponse);
            return { summary, outline, source: this.currentProvider };

        } catch (e: any) {
            console.warn(`HybridSummarizer: ${this.currentProvider} failed (Check network/Airplane mode):`, e.message);
            return null;
        }
    }

    private simpleHash(str: string): string {
        let h = 0;
        for (let i = 0; i < str.length; i++) {
            h = ((h << 5) - h) + str.charCodeAt(i);
            h |= 0;
        }
        return h.toString();
    }

    getStats() {
        return (Object.entries(this.providers) as [Provider, ProviderState][]).map(([name, p]) => ({
            name: name,
            used: p.used,
            limit: p.limit,
            remaining: p.limit - p.used,
            resetIn: Math.ceil((86400000 - (Date.now() - p.lastReset)) / 3600000) + 'h',
        }));
    }
}

export default new HybridSummarizer();

class LocalEngine {
    summarize(text: string, ratio: number = 0.3): string {
        if (!text || text.length < 50) return text;

        const sentences = this.splitSentences(text);
        if (sentences.length <= 3) return text;

        const wordFreq = this.getWordFrequency(text);
        const numSummary = Math.max(1, Math.floor(sentences.length * ratio));

        const scored = sentences.map((sent, idx) => ({
            text: sent,
            score: this.scoreSentence(sent, wordFreq),
            index: idx,
        }));

        return scored
            .sort((a, b) => b.score - a.score)
            .slice(0, numSummary)
            .sort((a, b) => a.index - b.index)
            .map(s => s.text)
            .join(' ');
    }

    private splitSentences(text: string): string[] {
        return text
            .replace(/([.!?])\s+/g, '$1|')
            .split('|')
            .map(s => s.trim())
            .filter(s => s.length > 10);
    }

    private getWordFrequency(text: string): Record<string, number> {
        const stopWords = new Set(['the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'but', 'in', 'to', 'of', 'for', 'with', 'as', 'this', 'that']);
        const words = text.toLowerCase().match(/\b[a-z]{4,}\b/g) || [];
        const freq: Record<string, number> = {};
        words.forEach(w => {
            if (!stopWords.has(w)) freq[w] = (freq[w] || 0) + 1;
        });
        return freq;
    }

    private scoreSentence(sentence: string, wordFreq: Record<string, number>): number {
        const words = sentence.toLowerCase().match(/\b[a-z]{4,}\b/g) || [];
        if (!words.length) return 0;
        const score = words.reduce((sum, w) => sum + (wordFreq[w] || 0), 0);
        return score / words.length;
    }
}

export default new LocalEngine();

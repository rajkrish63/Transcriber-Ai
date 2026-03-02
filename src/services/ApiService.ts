import axios from 'axios';
import { Platform } from 'react-native';

class ApiService {
  private static instance: ApiService;
  private baseUrl: string = 'http://10.163.77.68:5000'; // Default PC IP

  private constructor() { }

  public static getInstance(): ApiService {
    if (!ApiService.instance) {
      ApiService.instance = new ApiService();
    }
    return ApiService.instance;
  }

  public setBaseUrl(url: string) {
    // Ensure protocol is present
    if (!url.startsWith('http')) {
      this.baseUrl = `http://${url}`;
    } else {
      this.baseUrl = url;
    }
    // Remove trailing slash
    if (this.baseUrl.endsWith('/')) {
      this.baseUrl = this.baseUrl.slice(0, -1);
    }
  }

  public getBaseUrl(): string {
    return this.baseUrl;
  }

  public async createSession(): Promise<string> {
    try {
      const response = await axios.post(`${this.baseUrl}/sessions/create`, {});
      if (response.data && response.data.session_id) {
        return response.data.session_id;
      }
      throw new Error('Invalid response from server');
    } catch (error) {
      console.error('Create Session Error:', error);
      throw error;
    }
  }

  public async uploadChunk(sessionId: string, filePath: string): Promise<void> {
    const formData = new FormData();
    const filename = filePath.split('/').pop() || 'chunk.wav';

    // React Native needs specific object for file upload
    const file = {
      uri: Platform.OS === 'android' ? `file://${filePath}` : filePath,
      type: 'audio/wav',
      name: filename,
    };

    formData.append('audio', file as any);

    try {
      await axios.post(`${this.baseUrl}/sessions/${sessionId}/chunk`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
    } catch (error) {
      console.error('Upload Chunk Error:', error);
      // We might want to queue for retry here
      throw error;
    }
  }

  public async stopSession(sessionId: string): Promise<void> {
    try {
      await axios.post(`${this.baseUrl}/sessions/${sessionId}/stop`);
    } catch (error) {
      console.error('Stop Session Error:', error);
      throw error;
    }
  }

  public async getTranscript(sessionId: string): Promise<string> {
    try {
      const response = await axios.get(`${this.baseUrl}/sessions/${sessionId}`);
      return response.data.transcript || '';
    } catch (error) {
      console.error('Get Transcript Error:', error);
      return '';
    }
  }

  public async getSummary(sessionId: string): Promise<string> {
    try {
      const response = await axios.get(`${this.baseUrl}/sessions/${sessionId}/summary`);
      return response.data.summary || '';
    } catch (error) {
      console.error('Get Summary Error:', error);
      return '';
    }
  }

  public async getSessionStatus(sessionId: string): Promise<any> {
    try {
      const response = await axios.get(`${this.baseUrl}/sessions/${sessionId}/status`);
      return response.data;
    } catch (error) {
      console.error('Get Status Error:', error);
      return { stage: 'unknown', progress: 0 };
    }
  }
}

export default ApiService.getInstance();

import React, { createContext, useContext, useEffect, useState } from 'react';
import SessionStateService, { SessionSnapshot } from '../services/SessionStateService';

interface RecordingContextType {
    session: SessionSnapshot;
    isRecording: boolean;
}

const RecordingContext = createContext<RecordingContextType>({
    session: SessionStateService.getSnapshot(),
    isRecording: false,
});

export const RecordingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [session, setSession] = useState<SessionSnapshot>(SessionStateService.getSnapshot());

    useEffect(() => {
        const handler = (snap: SessionSnapshot) => setSession(snap);
        SessionStateService.on('change', handler);
        return () => { SessionStateService.off('change', handler); };
    }, []);

    return (
        <RecordingContext.Provider value={{ session, isRecording: session.state === 'RECORDING' }}>
            {children}
        </RecordingContext.Provider>
    );
};

export const useRecordingSession = () => useContext(RecordingContext);

export default RecordingContext;

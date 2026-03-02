import notifee, { AndroidAction, AndroidImportance, AndroidStyle, EventType, AndroidForegroundServiceType } from '@notifee/react-native';
import { DeviceEventEmitter } from 'react-native';

class NotificationService {
    private static instance: NotificationService;
    private channelId: string = 'recording';

    private constructor() {
        this.createChannel();
        // Handle notification button presses when app is in foreground
        notifee.onForegroundEvent(({ type, detail }) => {
            if (type === EventType.ACTION_PRESS) {
                const id = detail.pressAction?.id;
                if (id === 'stop') DeviceEventEmitter.emit('NOTIFICATION_STOP');
                else if (id === 'pause') DeviceEventEmitter.emit('NOTIFICATION_PAUSE');
                else if (id === 'resume') DeviceEventEmitter.emit('NOTIFICATION_RESUME');
            }
        });
    }

    public static getInstance(): NotificationService {
        if (!NotificationService.instance) {
            NotificationService.instance = new NotificationService();
        }
        return NotificationService.instance;
    }

    private async createChannel() {
        await notifee.createChannel({
            id: this.channelId,
            name: 'Recording Service',
            importance: AndroidImportance.HIGH,
            vibration: false,
        });
    }

    public async displayRecordingNotification(timerStr: string, isPaused: boolean = false) {
        const actions: AndroidAction[] = [
            {
                title: isPaused ? 'Resume' : 'Pause',
                pressAction: { id: isPaused ? 'resume' : 'pause' },
            },
            {
                title: 'Stop',
                pressAction: { id: 'stop' },
            },
        ];

        await notifee.displayNotification({
            id: 'recording_status',
            title: isPaused ? 'Recording Paused' : 'Recording in Progress...',
            body: `Elapsed Time: ${timerStr}`,
            android: {
                channelId: this.channelId,
                asForegroundService: true,
                foregroundServiceTypes: [
                    AndroidForegroundServiceType.FOREGROUND_SERVICE_TYPE_MICROPHONE,
                ],
                smallIcon: 'ic_notification',
                color: '#4A90D9',
                colorized: true,
                ongoing: true,
                importance: AndroidImportance.HIGH,
                onlyAlertOnce: true,
                pressAction: {
                    id: 'default',
                    launchActivity: 'default',
                },
                actions: actions,
            },
        });
    }

    public async stopNotification() {
        await notifee.stopForegroundService();
        await notifee.cancelNotification('recording_status');
    }
}

export default NotificationService.getInstance();

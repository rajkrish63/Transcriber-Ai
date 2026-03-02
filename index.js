import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';
import notifee, { EventType } from '@notifee/react-native';
import { DeviceEventEmitter } from 'react-native';

/**
 * Foreground service: keeps JavaScript alive while app is backgrounded.
 * This is the ONLY place the promise remains unresolved, letting Android
 * know the service should stay running.
 */
notifee.registerForegroundService((notification) => {
    return new Promise(() => {
        // This promise intentionally never resolves —
        // Android keeps the foreground service (and JS thread) alive.
        // We handle all logic via SessionStateService / RecordingManager.
    });
});

/**
 * Background event handler: handles notification button presses when
 * the app has been swiped away and is not in the foreground.
 */
notifee.onBackgroundEvent(async ({ type, detail }) => {
    if (type === EventType.ACTION_PRESS) {
        const actionId = detail.pressAction?.id;
        if (actionId === 'stop') {
            DeviceEventEmitter.emit('NOTIFICATION_STOP');
        } else if (actionId === 'pause') {
            DeviceEventEmitter.emit('NOTIFICATION_PAUSE');
        } else if (actionId === 'resume') {
            DeviceEventEmitter.emit('NOTIFICATION_RESUME');
        }
    }
});

AppRegistry.registerComponent(appName, () => App);

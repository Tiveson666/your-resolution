import { Platform } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';
import {
  ACTIVE_YEAR,
  WIDGET_MAX_ITEMS,
  WIDGET_NAME,
} from '../constants/config';
import { getPinnedResolutionsForWidget } from '../db/resolutionRepo';
import { buildResolutionWidgetRepresentation } from './ResolutionWidget';

export async function refreshResolutionWidget(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }

  try {
    const items = await getPinnedResolutionsForWidget(
      ACTIVE_YEAR,
      WIDGET_MAX_ITEMS
    );
    await requestWidgetUpdate({
      widgetName: WIDGET_NAME,
      renderWidget: () => buildResolutionWidgetRepresentation(items),
    });
  } catch (error) {
    if (__DEV__) {
      console.warn('Failed to refresh ResolutionWidget:', error);
    }
  }
}

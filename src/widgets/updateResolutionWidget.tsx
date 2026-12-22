import { Platform } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { getPinnedResolutionsForWidget } from '../db/resolutionRepo';
import { ResolutionWidget } from './ResolutionWidget';

const WIDGET_NAME = 'ResolutionWidget';
const ACTIVE_YEAR = 2027;

export async function refreshResolutionWidget(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }

  try {
    const items = await getPinnedResolutionsForWidget(ACTIVE_YEAR, 3);
    await requestWidgetUpdate({
      widgetName: WIDGET_NAME,
      renderWidget: () => <ResolutionWidget resolutions={items} />,
    });
  } catch {
  }
}
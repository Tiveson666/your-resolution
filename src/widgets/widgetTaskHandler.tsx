import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import {
  ACTIVE_YEAR,
  WIDGET_MAX_ITEMS,
  WIDGET_NAME,
} from '../constants/config';
import { getPinnedResolutionsForWidget } from '../db/resolutionRepo';
import { buildResolutionWidgetRepresentation } from './ResolutionWidget';

export async function widgetTaskHandler(
  props: WidgetTaskHandlerProps
): Promise<void> {
  if (props.widgetInfo.widgetName !== WIDGET_NAME) {
    return;
  }

  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED': {
      try {
        const items = await getPinnedResolutionsForWidget(
          ACTIVE_YEAR,
          WIDGET_MAX_ITEMS
        );
        props.renderWidget(buildResolutionWidgetRepresentation(items));
      } catch (error) {
        if (__DEV__) {
          console.warn('Failed to render ResolutionWidget:', error);
        }
        props.renderWidget(buildResolutionWidgetRepresentation([]));
      }
      break;
    }
    case 'WIDGET_DELETED':
    case 'WIDGET_CLICK':
    default:
      break;
  }
}

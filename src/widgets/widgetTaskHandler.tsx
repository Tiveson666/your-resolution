import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { getPinnedResolutionsForWidget } from '../db/resolutionRepo';
import { ResolutionWidget } from './ResolutionWidget';

const WIDGET_NAME = 'ResolutionWidget';
const ACTIVE_YEAR = 2027;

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
        const items = await getPinnedResolutionsForWidget(ACTIVE_YEAR, 3);
        props.renderWidget(<ResolutionWidget resolutions={items} />);
      } catch {
        props.renderWidget(<ResolutionWidget resolutions={[]} />);
      }
      break;
    }
    case 'WIDGET_DELETED':
    case 'WIDGET_CLICK':
    default:
      break;
  }
}
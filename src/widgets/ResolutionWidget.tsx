import type { ColorSchemeName } from 'react-native';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { ACTIVE_YEAR, WIDGET_MAX_ITEMS } from '../constants/config';
import { getThemeColors } from '../constants/theme';
import type { Resolution } from '../types/resolution';
import { formatWidgetProgress } from '../utils/format';

interface ResolutionWidgetProps {
  resolutions: Resolution[];
  colorScheme?: ColorSchemeName;
}

export function ResolutionWidget({
  resolutions,
  colorScheme = 'dark',
}: ResolutionWidgetProps) {
  const items = resolutions.slice(0, WIDGET_MAX_ITEMS);
  const colors = getThemeColors(colorScheme);

  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'column',
        justifyContent: 'flex-start',
        backgroundColor: colors.surface as `#${string}`,
        borderRadius: 16,
        padding: 14,
      }}
    >
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 8,
        }}
      >
        <TextWidget
          text="yourRESOLUTION"
          style={{
            fontSize: 13,
            fontWeight: '700',
            color: colors.text as `#${string}`,
          }}
        />
        <TextWidget
          text={String(ACTIVE_YEAR)}
          style={{
            fontSize: 11,
            fontWeight: '600',
            color: colors.progressFill as `#${string}`,
          }}
        />
      </FlexWidget>

      {items.length === 0 ? (
        <FlexWidget
          style={{
            width: 'match_parent',
            flexDirection: 'column',
            justifyContent: 'center',
            paddingVertical: 10,
          }}
        >
          <TextWidget
            text="Belum ada resolusi yang dipin."
            style={{
              fontSize: 12,
              fontWeight: '600',
              color: colors.text as `#${string}`,
            }}
          />
          <FlexWidget style={{ height: 4 }} />
          <TextWidget
            text="Buka aplikasi lalu aktifkan Pin pada target utama."
            style={{
              fontSize: 11,
              color: colors.textSecondary as `#${string}`,
            }}
          />
        </FlexWidget>
      ) : (
        <FlexWidget
          style={{
            width: 'match_parent',
            flexDirection: 'column',
          }}
        >
          {items.map((item, index) => (
            <FlexWidget
              key={item.id}
              style={{
                width: 'match_parent',
                flexDirection: 'column',
                backgroundColor: colors.surfaceMuted as `#${string}`,
                borderRadius: 10,
                paddingHorizontal: 10,
                paddingVertical: 6,
                marginBottom: index < items.length - 1 ? 6 : 0,
              }}
            >
              <TextWidget
                text={item.title}
                maxLines={1}
                truncate="END"
                style={{
                  fontSize: 12,
                  fontWeight: '600',
                  color: colors.text as `#${string}`,
                }}
              />
              <TextWidget
                text={formatWidgetProgress(item)}
                maxLines={1}
                truncate="END"
                style={{
                  fontSize: 11,
                  color: colors.progressFill as `#${string}`,
                }}
              />
            </FlexWidget>
          ))}
        </FlexWidget>
      )}
    </FlexWidget>
  );
}

export function buildResolutionWidgetRepresentation(resolutions: Resolution[]) {
  return {
    light: <ResolutionWidget resolutions={resolutions} colorScheme="light" />,
    dark: <ResolutionWidget resolutions={resolutions} colorScheme="dark" />,
  };
}

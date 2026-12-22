import { FlexWidget, TextWidget } from 'react-native-android-widget';
import type { Resolution } from '../types/resolution';

interface ResolutionWidgetProps {
  resolutions: Resolution[];
}

function formatNumber(value: number): string {
  if (Number.isInteger(value)) {
    return String(value);
  }
  return value.toFixed(1).replace(/\.0$/, '');
}

function formatProgress(resolution: Resolution): string {
  const unitSuffix = resolution.unit ? ` ${resolution.unit}` : '';
  const currentText = formatNumber(resolution.currentValue);

  if (resolution.targetValue !== null && resolution.targetValue > 0) {
    const ratio = Math.min(
      1,
      Math.max(0, resolution.currentValue / resolution.targetValue)
    );
    const percent = Math.round(ratio * 100);
    return `${currentText}/${formatNumber(resolution.targetValue)}${unitSuffix} · ${percent}%`;
  }

  if (resolution.trackerType === 'MILESTONE') {
    return `${currentText} tahap selesai`;
  }

  return `${currentText}${unitSuffix || ' kali'}`;
}

export function ResolutionWidget({ resolutions }: ResolutionWidgetProps) {
  const items = resolutions.slice(0, 3);

  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'column',
        justifyContent: 'flex-start',
        backgroundColor: '#171719',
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
            color: '#F4F4F2',
          }}
        />
        <TextWidget
          text="2027"
          style={{
            fontSize: 11,
            fontWeight: '600',
            color: '#3BA385',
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
              color: '#F4F4F2',
            }}
          />
          <FlexWidget style={{ height: 4 }} />
          <TextWidget
            text="Buka aplikasi lalu aktifkan Pin pada target utama."
            style={{
              fontSize: 11,
              color: '#A3A39D',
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
                backgroundColor: '#222226',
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
                  color: '#F4F4F2',
                }}
              />
              <TextWidget
                text={formatProgress(item)}
                maxLines={1}
                truncate="END"
                style={{
                  fontSize: 11,
                  color: '#3BA385',
                }}
              />
            </FlexWidget>
          ))}
        </FlexWidget>
      )}
    </FlexWidget>
  );
}
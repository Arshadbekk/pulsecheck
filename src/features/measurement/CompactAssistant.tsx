import type { RefObject } from 'react';
import { Check, Circle, AlertCircle, ScanLine, Fingerprint, Sun, Activity } from 'lucide-react';
import type { Key, Translator } from '@/lib/i18n';
import type { CompactStatus, Tone } from './compactStatus';

function Mark({ tone }: { tone: Tone }) {
    const Icon = tone === 'good' ? Check : tone === 'warning' ? AlertCircle : tone === 'working' ? ScanLine : Circle;
    return <Icon size={13} strokeWidth={2} aria-hidden="true"/>;
}

/** Keep this video mounted for the entire camera session; the thumbnail is live, not a simulated pulse. */
export function CompactAssistant({ t, status, video, previewReady }: {
    t: Translator; status: CompactStatus; video: RefObject<HTMLVideoElement | null>; previewReady: boolean;
}) {
    const rows = [
        { label: 'compactFinger' as Key, Icon: Fingerprint, value: status.finger },
        { label: 'compactLight' as Key, Icon: Sun, value: status.light },
        { label: 'compactSignal' as Key, Icon: Activity, value: status.signal },
    ];
    return <div className="compact-assistant" data-testid="compact-assistant" data-tone={status.tone}>
        <div className="compact-main">
            <div className="preview-frame compact-preview" data-tone={status.finger.tone}>
                <video ref={video} muted playsInline autoPlay aria-label={t('previewLabel')}/>
                <div className="preview-target" aria-hidden="true"/>
                {!previewReady && <span className="preview-empty">{t('previewEmpty')}</span>}
                <span className="compact-preview-mark" aria-hidden="true"><Mark tone={status.finger.tone}/></span>
            </div>
            <div className="compact-statuses">
                <span className="micro compact-kicker">{t('placeAssistant')}</span>
                <dl>
                    {rows.map(({label, Icon, value}) => <div className="compact-status-row" key={label} data-tone={value.tone}>
                        <dt><Icon size={13} aria-hidden="true"/>{t(label)}</dt>
                        <dd><Mark tone={value.tone}/><span>{t(value.text)}</span></dd>
                    </div>)}
                </dl>
            </div>
        </div>
        <div className="compact-instruction" role="status" aria-live="polite" aria-atomic="true">
            <strong>{t(status.title)}</strong>
            <p>{t(status.hint)}</p>
        </div>
    </div>;
}

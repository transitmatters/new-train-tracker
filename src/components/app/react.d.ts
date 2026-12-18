import 'react';

declare module 'react' {
    interface CSSProperties {
        '--drag'?: string;
        '--tab-color'?: string;
        '--x'?: string;
        '--size'?: string;
        '--drift'?: string;
        '--opacity'?: string;
        '--duration'?: string;
        '--delay'?: string;
    }
}

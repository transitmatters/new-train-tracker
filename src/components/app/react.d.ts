import 'react';

declare module 'react' {
    interface CSSProperties {
        '--drag'?: string;
        '--tab-color'?: string;
    }
}

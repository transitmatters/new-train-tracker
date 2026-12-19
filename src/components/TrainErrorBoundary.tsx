import { Component, ReactNode } from 'react';

interface TrainErrorBoundaryProps {
    // When this changes (the train has moved), drawing the train is tried again
    resetKey: string;
    children: ReactNode;
}

interface TrainErrorBoundaryState {
    hasError: boolean;
}

// One train that can't be drawn leaves itself off the map, instead of taking the whole map with it.
// React still reports the error to the console, where Datadog picks it up on beta.
export class TrainErrorBoundary extends Component<
    TrainErrorBoundaryProps,
    TrainErrorBoundaryState
> {
    state: TrainErrorBoundaryState = { hasError: false };

    static getDerivedStateFromError(): TrainErrorBoundaryState {
        return { hasError: true };
    }

    componentDidUpdate(prevProps: TrainErrorBoundaryProps) {
        if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
            this.setState({ hasError: false });
        }
    }

    render() {
        return this.state.hasError ? null : this.props.children;
    }
}

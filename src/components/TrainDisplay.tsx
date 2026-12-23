import { MouseEvent, useState, useEffect } from 'react';
import classNames from 'classnames';
import { Spring } from 'react-spring/renderprops';

import { getTrainOffset } from '../interpolation';
import { prefersReducedMotion } from './util';
import { Color, Route, Train } from '../types';
import { isHolidaySeason } from '../seasons';

const getSpringConfig = () => {
    if (prefersReducedMotion()) {
        return { duration: 0 };
    }
    return undefined;
};

// A notched arrowhead pointing along +x (the marker is rotated to the direction of travel).
// The notch and long tip make the heading readable at a glance, even on diagonal branches
// where a plain equilateral triangle looks like it could point several ways (#215).
const ARROWHEAD_POINTS = [
    [2.4, 0],
    [-1.6, 1.9],
    [-0.7, 0],
    [-1.6, -1.9],
]
    .map(([x, y]) => `${x},${y}`)
    .join(' ');

export const getTrainElementId = ({ vehicleId }: Train) => `train-${vehicleId}`;

export const TrainDisplay = ({
    train,
    route,
    colors,
    onSelect,
    onTap,
    isSelected,
}: {
    train: Train;
    route: Route;
    colors: Color;
    onSelect: (train: Train) => void;
    // A tap can be meant for another train in the same place, so it's up to the map
    onTap: (event: MouseEvent, train: Train) => void;
    isSelected: boolean;
}) => {
    const { direction, isPrideCar } = train;
    // Holiday wraps come off after the season, so only decorate them while it's in season
    const isHolidayCar = train.isHolidayCar && isHolidaySeason();

    const { pathInterpolator } = route;

    const [element, setElement] = useState<SVGGElement | null>(null);
    const offset = getTrainOffset(train, route);

    useEffect(() => {
        if (element && isSelected) {
            // The page's scroll-padding keeps the train clear of the header and the sheet
            element.scrollIntoView({
                behavior: prefersReducedMotion() ? 'auto' : 'smooth',
                block: 'center',
            });
        }
    }, [element, isSelected]);

    const renderTrainMarker = (isFourCar: boolean, correctedTheta: number) => {
        const prideColors = ['#e40303', '#ff8c00', '#ffed00', '#008018', '#0066ff', '#732982'];
        const circumference = 2 * Math.PI * 3.326;
        const segmentLength = circumference / 6;

        return (
            <g>
                <circle
                    cx={0}
                    cy={0}
                    r={3.326}
                    fill={colors.train}
                    stroke={isSelected ? 'white' : 'none'}
                    textAnchor="middle"
                />
                {isPrideCar && (
                    <g>
                        <animateTransform
                            attributeName="transform"
                            type="rotate"
                            values="0 0 0;360 0 0"
                            dur="5s"
                            repeatCount="indefinite"
                        />
                        {prideColors.map((color, index) => (
                            <circle
                                key={index}
                                cx={0}
                                cy={0}
                                r={3.326}
                                fill="none"
                                stroke={color}
                                strokeWidth={0.8}
                                strokeDasharray={`${segmentLength} ${circumference - segmentLength}`}
                                strokeDashoffset={-index * segmentLength}
                                transform={`rotate(-90)`}
                            />
                        ))}
                    </g>
                )}
                {isHolidayCar && (
                    <g>
                        <animateTransform
                            attributeName="transform"
                            type="rotate"
                            values="0 0 0;360 0 0"
                            dur="8s"
                            repeatCount="indefinite"
                        />
                        {/* Outer snowflake circle */}
                        <circle
                            cx={0}
                            cy={0}
                            r={3.326}
                            fill="none"
                            stroke="#00bfff"
                            strokeWidth={0.6}
                            opacity={0.8}
                        />
                        {/* Snowflake arms - 6 main points */}
                        {[0, 60, 120, 180, 240, 300].map((angle) => (
                            <g key={angle} transform={`rotate(${angle})`}>
                                {/* Main arm */}
                                <line
                                    x1={0}
                                    y1={0}
                                    x2={0}
                                    y2={-4}
                                    stroke="#1e90ff"
                                    strokeWidth={0.5}
                                />
                                {/* Side branches */}
                                <line
                                    x1={0}
                                    y1={-2.5}
                                    x2={1}
                                    y2={-3.2}
                                    stroke="#1e90ff"
                                    strokeWidth={0.4}
                                />
                                <line
                                    x1={0}
                                    y1={-2.5}
                                    x2={-1}
                                    y2={-3.2}
                                    stroke="#1e90ff"
                                    strokeWidth={0.4}
                                />
                            </g>
                        ))}
                        {/* Subtle glow effect */}
                        <circle
                            cx={0}
                            cy={0}
                            r={3.326}
                            fill="none"
                            stroke="#87ceeb"
                            strokeWidth={0.3}
                            opacity={0.6}
                            style={{
                                filter: 'drop-shadow(0 0 1.5px rgba(30, 144, 255, 0.6))',
                            }}
                        />
                    </g>
                )}
                <polygon points={ARROWHEAD_POINTS} fill={'white'} />
                {isFourCar ? (
                    <g transform={`rotate(${90 - correctedTheta})`}>
                        <circle
                            cx={-2}
                            cy={-3}
                            r={2}
                            fill={'#ffffff'}
                            stroke={isSelected ? 'white' : undefined}
                            textAnchor="middle"
                            style={{ filter: 'drop-shadow( 0px 0px 1px rgba(0, 0, 0, .3))' }}
                        />
                        <text fontWeight={700} fontSize={3} x={2} y={-1} transform="rotate(-90)">
                            4
                        </text>
                    </g>
                ) : (
                    <></>
                )}
            </g>
        );
    };

    return (
        <Spring to={{ offset }} config={getSpringConfig()}>
            {(spring) => {
                const { x, y, theta } = pathInterpolator!(spring.offset ?? 0);
                const correctedTheta = direction === 1 ? 180 + theta : theta;
                return (
                    <>
                        <g
                            id={getTrainElementId(train)}
                            data-vehicle-id={train.vehicleId}
                            className={classNames('train', isSelected && 'tracked')}
                            tabIndex={0}
                            role="listitem"
                            ref={setElement}
                            transform={`translate(${x}, ${y}) rotate(${correctedTheta})`}
                            onClick={(event) => onTap(event, train)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    onSelect(train);
                                }
                            }}
                        >
                            {/* Finger-sized target; the marker itself is only about 26px */}
                            <circle r={5.8} fill="transparent" />
                            {renderTrainMarker(train.isFourCar, correctedTheta)}
                        </g>
                    </>
                );
            }}
        </Spring>
    );
};

export type studySpot = {
    id: string;
    name: string;
    lngLat: [number, number];
};

export type studySpotProps = {
    spots: studySpot[];
}


export type studySpot = {
    id: string;
    name: string;
    lngLat: [number, number];
};

export type studySpotProps = {
    spots: studySpot[];
}

export const studyspots: studySpot[] = [{
    id: 'stadium',
    name: 'stadium',
    lngLat: [-84.4850, 42.7282],
},
{id: 'library',
  name: 'Library',
  lngLat: [-84.4832, 42.7309]
}]

'use client';

import { useEffect, useRef } from "react";
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import type { studySpotProps } from "./studyspots";

mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN

export default function MapComponent({ spots }: studySpotProps) {
    const mapContainerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (!mapContainerRef.current) return;

        const map = new mapboxgl.Map({
            container: mapContainerRef.current,
            style: 'mapbox://styles/mapbox/streets-v12',
            center: [-84.4850, 42.7282],
            zoom: 13,
        });

        spots.map((spot, index) => {
            const marker = new mapboxgl.Marker({color: 'green' })
                    .setLngLat(spot.lngLat)
                    .addTo(map)
        })

        

        


        return () => {
            map.remove();
            mapContainerRef.current = null;
        };

    }, [spots]);

    return <div ref={mapContainerRef} style={{ width: '100%', height: '100%'}} />;
}
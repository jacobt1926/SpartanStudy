import Image from "next/image";
import MapComponent from "./components/map";
import { studySpot } from "./components/studyspots";

const studyspots: studySpot[] = [{
    id: 'stadium',
    name: 'stadium',
    lngLat: [-84.4850, 42.7282],
},
{id: 'library',
  name: 'Library',
  lngLat: [-84.4832, 42.7309]
}]



export default function Home() {
  return (
    <div className="main-map">
      <MapComponent spots={studyspots}/>
    </div>
  );
}

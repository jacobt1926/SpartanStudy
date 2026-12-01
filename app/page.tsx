import Image from "next/image";
import MapComponent from "./components/map";
import { studyspots } from "./components/studyspots";




export default function Home() {
  return (
    <div className="main-map">
      <MapComponent spots={studyspots}/>
    </div>
  );
}

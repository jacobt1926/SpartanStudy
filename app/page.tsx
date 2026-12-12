import { spotRepository } from "@/lib/spots/repository";
import { StudyExplorer } from "./components/StudyExplorer";

export default function Home() {
  const spots = spotRepository.getAllSpots();
  return <StudyExplorer initialSpots={spots} />;
}

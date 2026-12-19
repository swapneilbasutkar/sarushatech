import { Hero } from "@/components/home/Hero";
import { Stats } from "@/components/home/Stats";
import { BrandMarquee } from "@/components/home/BrandMarquee";
import { CategoryBento } from "@/components/home/CategoryBento";
import { BrandGroups } from "@/components/home/BrandGroups";
import { WhySarusha } from "@/components/home/WhySarusha";
import { Showroom } from "@/components/home/Showroom";
import { CtaBand } from "@/components/home/CtaBand";

export default function Home() {
  return (
    <div data-testid="home-page">
      <Hero />
      <Stats />
      <BrandMarquee />
      <CategoryBento />
      <BrandGroups />
      <WhySarusha />
      <Showroom />
      <CtaBand />
    </div>
  );
}

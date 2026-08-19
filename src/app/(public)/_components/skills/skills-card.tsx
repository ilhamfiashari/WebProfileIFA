import { Icons } from "../common/icons";
import Rating from "./rating";
import type { SkillEntry } from "@/utils/api";

interface SkillsCardProps {
  skills: SkillEntry[];
}

export default function SkillsCard({ skills }: SkillsCardProps) {
  return (
    <div className="mx-auto grid justify-center gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {skills.map((skill) => {
        const SkillIcon = Icons[skill.icon as keyof typeof Icons] ?? Icons.star;
        return (
          <div key={skill.id} className="relative overflow-hidden rounded-lg border bg-background p-2">
            <div className="flex h-[230px] flex-col justify-between rounded-md p-6 sm:h-[230px]">
              <SkillIcon className="w-[50px] h-[50px]" />
              <div className="space-y-2">
                <h3 className="font-bold">{skill.name}</h3>
                <p className="text-sm text-muted-foreground">{skill.description}</p>
                <Rating stars={skill.rating} />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

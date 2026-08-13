import { useNavigate } from "react-router";

import { TeamFormSheet } from "@/components/custom/team-form-sheet";
import { ListTeam } from "./list";

export const CreateTeam = () => {
  const navigate = useNavigate();

  return (
    <>
      <ListTeam />
      <TeamFormSheet
        open={true}
        onOpenChange={(open) => {
          if (!open) {
            navigate("/teams");
          }
        }}
      />
    </>
  );
};

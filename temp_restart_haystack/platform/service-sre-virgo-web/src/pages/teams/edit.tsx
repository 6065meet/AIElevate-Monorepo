import { useOne } from "@refinedev/core";
import { useNavigate, useParams } from "react-router";

import { TeamFormSheet } from "@/components/custom/team-form-sheet";
import { ListTeam } from "./list";

export const EditTeam = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const { query } = useOne({
    resource: "teams",
    id: id || "",
  });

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
        team={query.data?.data}
      />
    </>
  );
};

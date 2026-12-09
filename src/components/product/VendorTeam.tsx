import { useState } from "react";
import { UserPlus, UsersRound } from "lucide-react";
import { Panel } from "./WorkspaceLayout";
import { ErrorState, Loading } from "./Loading";
import { shortDate } from "@/lib/format";
import { trpc } from "@/providers/trpc";
import { useWorkspace } from "@/providers/workspace";

const EMPTY = { firstName: "", lastName: "", email: "" };

/** The people who can sign in to this business. The owner adds and removes admins; admins can see who's on the team. */
export function VendorTeam() {
  const { token, user } = useWorkspace();
  const utils = trpc.useUtils();
  const team = trpc.vendor.team.useQuery({ token });
  const [form, setForm] = useState(EMPTY);
  const [notice, setNotice] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(0);
  const invite = trpc.vendor.inviteAdmin.useMutation({
    onSuccess: (result) => {
      setNotice(result.emailSent ? `${form.email} was added. They'll get an email to set their password, then they can sign in.` : `${form.email} was added. They can sign in now with their existing account.`);
      setForm(EMPTY);
      utils.vendor.team.invalidate();
    },
  });
  const remove = trpc.vendor.removeAdmin.useMutation({ onSuccess: () => { setConfirmRemove(0); utils.vendor.team.invalidate(); } });

  if (team.isLoading) return <Panel title="Your team"><Loading /></Panel>;
  if (team.error) return <Panel title="Your team"><ErrorState message={team.error.message} retry={team.refetch} /></Panel>;
  const { myRole, members } = team.data!;
  const isOwner = myRole === "owner";

  return <div className="vendor-grid">
    <Panel title="Your team" action={<span className="result-count"><UsersRound size={14} /> {members.length} {members.length === 1 ? "person" : "people"}</span>}>
      <div className="table-wrap"><table>
        <thead><tr><th>Name</th><th>Role</th><th>Added</th>{isOwner && <th />}</tr></thead>
        <tbody>{members.map((member) => <tr key={member.userId}>
          <td>{member.name}{member.userId === user.id && " (you)"}<small className="table-sub">{member.email}</small></td>
          <td><span className={`state-badge state-${member.role === "owner" ? "verified" : "active"}`}><span aria-hidden="true" />{member.role === "owner" ? "Owner" : "Admin"}</span></td>
          <td>{shortDate(member.addedAt)}</td>
          {isOwner && <td>{member.role === "admin" && (confirmRemove === member.userId
            ? <span className="inline-actions"><button type="button" className="button danger" disabled={remove.isPending} onClick={() => remove.mutate({ token, userId: member.userId })}>Yes, remove</button><button type="button" className="button secondary" onClick={() => setConfirmRemove(0)}>Keep</button></span>
            : <button type="button" className="button secondary" onClick={() => { remove.reset(); setConfirmRemove(member.userId); }}>Remove</button>)}</td>}
        </tr>)}</tbody>
      </table></div>
      {remove.error && <p className="form-error">{remove.error.message}</p>}
      <p className="table-note">Admins can manage products, commission terms, sales and support. Only the owner can add funds, change the integration key or change the team.</p>
    </Panel>
    {isOwner ? <Panel title="Add an admin">
      <form className="form-stack" onSubmit={(event) => { event.preventDefault(); setNotice(""); invite.mutate({ token, ...form }); }}>
        <div className="form-row">
          <label>First name<input value={form.firstName} onChange={(event) => setForm({ ...form, firstName: event.target.value })} required maxLength={80} autoComplete="off" /></label>
          <label>Last name<input value={form.lastName} onChange={(event) => setForm({ ...form, lastName: event.target.value })} required maxLength={80} autoComplete="off" /></label>
        </div>
        <label>Work email<input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required maxLength={320} autoComplete="off" /></label>
        <button type="submit" className="button primary" disabled={invite.isPending}><UserPlus size={16} />{invite.isPending ? "Adding…" : "Add admin"}</button>
        {invite.error && <p className="form-error">{invite.error.message}</p>}
        {notice && <p className="success-message">{notice}</p>}
      </form>
    </Panel> : <Panel title="Adding people"><p>Ask your account owner to add or remove people.</p></Panel>}
  </div>;
}

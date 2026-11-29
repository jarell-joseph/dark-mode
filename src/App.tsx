
import { useEffect, useState, type ChangeEvent } from "react";

type Report = {
  location: string;
  type: string;
  description: string;
  peopleAffected?: string;
  image?: string;
  status?: string;
};

type Offer = {
  reportIndex: number;
  assistanceType: string;
  message: string;
};

const API_BASE = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const API = `${API_BASE}/api/reports`;

const types = [
  "Water", "Power", "Road", "Medical", "Food",
  "Communication", "Flooding", "Infrastructure", "Other"
];

const statuses = [
  "Submitted", "Help Dispatched", "In Progress", "Resolved"
];

const tasks = [
  "Distribute drinking water at an approved relief point",
  "Help prepare and distribute food packages at an organised relief centre",
  "Sort and pack donated relief supplies",
  "Organise and count supplies at an approved relief centre",
  "Help with activities at an approved shelter under supervision",
  "Share verified public information",
  "Support an organised relief collection"
];

function Header({ panel, title, children }: any) {
  return <header>
    <p className="eyebrow">{panel.toUpperCase()} PANEL</p>
    <h2>{title}</h2>
    <p>{children}</p>
  </header>;
}

function Stats({ items, className = "cards" }: any) {
  return <section className={className}>
    {items.map(([value, label]: [number, string]) =>
      <div className={className === "cards" ? "card" : "info-card"} key={label}>
        {className !== "cards" && <span>{label.toUpperCase()}</span>}
        <h3>{value}</h3>
        <p>{label}</p>
      </div>
    )}
  </section>;
}

function Photo({ report, className = "authority-image" }: any) {
  return report.image
    ? <img className={className} src={report.image} alt="Report photo" />
    : null;
}

function Status({ report, index, busy, update }: any) {
  const current = report.status || "Submitted";

  return <div className="authority-controls">
    <p><strong>Current Status:</strong> {current}</p>

    <div className="offer-actions">
      <button
        className="report-button"
        disabled={busy === index || current === "Help Dispatched" || current === "In Progress" || current === "Resolved"}
        onClick={() => update(index, "Help Dispatched")}
      >
        Send Help
      </button>

      <button
        className="offer-button"
        disabled={busy === index || current === "In Progress" || current === "Resolved"}
        onClick={() => update(index, "In Progress")}
      >
        In Progress
      </button>

      <button
        className="offer-button offered"
        disabled={busy === index || current === "Resolved"}
        onClick={() => update(index, "Resolved")}
      >
        Done
      </button>
    </div>

    {busy === index && <p className="update-people">Updating report...</p>}
  </div>;
}

function suggestions(type: string) {
  if (type === "Water") return [tasks[0], tasks[2], tasks[3], tasks[5]];
  if (type === "Food") return [tasks[1], tasks[2], tasks[3], tasks[5]];
  if (type === "Medical") return [tasks[2], tasks[3], tasks[5], tasks[6]];
  return [tasks[2], tasks[3], tasks[4], tasks[5], tasks[6]];
}

function assess(report: Report) {
  const weights: Record<string, number> = {
    Medical: 5,
    Flooding: 5,
    Water: 4,
    Food: 3,
    Road: 3,
    Power: 3,
    Infrastructure: 3,
    Communication: 2,
    Other: 1
  };

  const n = Number(report.peopleAffected);
  const people = !Number.isFinite(n) || n <= 0 ? 0 :
    n > 100 ? 4 : n > 50 ? 3 : n > 10 ? 2 : 1;

  const issue = weights[report.type] || 1;
  const score = issue + people;

  return {
    score,
    issue,
    people,
    level: score >= 9 ? "Critical" :
      score >= 7 ? "High" :
      score >= 4 ? "Moderate" : "Low"
  };
}

function App() {
  const [role, setRole] = useState("");
  const [page, setPage] = useState("dashboard");
  const [reports, setReports] = useState<Report[]>([]);
  const [error, setError] = useState("");
  const [authorityError, setAuthorityError] = useState("");
  const [busy, setBusy] = useState<number | null>(null);

  // Community
  const [location, setLocation] = useState("");
  const [type, setType] = useState("");
  const [description, setDescription] = useState("");
  const [people, setPeople] = useState("");
  const [photo, setPhoto] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [searchUpdates, setSearchUpdates] = useState("");
  const [updateFilter, setUpdateFilter] = useState("All");

  // Volunteer
  const [skills, setSkills] = useState<string[]>([]);
  const [availability, setAvailability] = useState("Available");
  const [savedProfile, setSavedProfile] = useState(false);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [volSearch, setVolSearch] = useState("");
  const [volFilter, setVolFilter] = useState("All");
  const [offering, setOffering] = useState<number | null>(null);
  const [offerType, setOfferType] = useState("");
  const [offerMessage, setOfferMessage] = useState("");

  // Authority
  const [authSearch, setAuthSearch] = useState("");
  const [authFilter, setAuthFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");

  // Backend
  async function loadReports() {
    try {
      const res = await fetch(API);
      if (!res.ok) throw new Error("Could not load reports");
      const data = await res.json();
      if (Array.isArray(data)) setReports(data);
    } catch (err) {
      console.error(err);
    }
  }

  useEffect(() => {
    if (role) void loadReports();
  }, [role, page]);

  async function updateStatus(index: number, status: string) {
    setAuthorityError("");
    setBusy(index);

    try {
      const res = await fetch(`${API}/${index}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status })
      });

      if (!res.ok) throw new Error("Update failed");
      await loadReports();
    } catch (err) {
      console.error(err);
      setAuthorityError("The report status could not be updated.");
    } finally {
      setBusy(null);
    }
  }

  async function submitReport() {
    setError("");
    setSubmitted(false);

    if (!location.trim() || !type || !description.trim()) {
      setError("Please fill in the location, problem type and description.");
      return;
    }

    try {
      const res = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          location: location.trim(),
          type,
          description: description.trim(),
          peopleAffected: people,
          image: photo
        })
      });

      if (!res.ok) throw new Error("Submission failed");

      setSubmitted(true);
      setLocation("");
      setType("");
      setDescription("");
      setPeople("");
      setPhoto("");
      await loadReports();
    } catch (err) {
      console.error(err);
      setError("Could not connect to the Dark Mode server.");
    }
  }

  function choosePhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select an image file.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Photo must be smaller than 5 MB.");
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setPhoto(reader.result as string);
      setError("");
    };
    reader.readAsDataURL(file);
  }

  function saveOffer(index: number) {
    const report = reports[index];

    if (!report || !offerType || !skills.includes(offerType) ||
      !suggestions(report.type).includes(offerType)) return;

    setOffers(current => [
      ...current.filter(o => o.reportIndex !== index),
      {
        reportIndex: index,
        assistanceType: offerType,
        message: offerMessage.trim()
      }
    ]);

    setOffering(null);
    setOfferType("");
    setOfferMessage("");
  }

  function toggleSkill(skill: string) {
    setSkills(current => current.includes(skill)
      ? current.filter(s => s !== skill)
      : [...current, skill]);

    setSavedProfile(false);
  }

  // Report data and filters
  const open = reports.map((report, index) => ({ report, index }))
    .filter(x => x.report.status !== "Resolved");

  const filteredUpdates = reports.filter(r =>
    `${r.location} ${r.description} ${r.type}`.toLowerCase()
      .includes(searchUpdates.toLowerCase()) &&
    (updateFilter === "All" || r.type === updateFilter)
  );

  const filteredVol = open.filter(({ report: r }) =>
    `${r.location} ${r.description} ${r.type}`.toLowerCase()
      .includes(volSearch.toLowerCase()) &&
    (volFilter === "All" || r.type === volFilter)
  );

  const filteredAuth = reports.map((report, index) => ({ report, index }))
    .filter(({ report: r }) =>
      `${r.location} ${r.description} ${r.type}`.toLowerCase()
        .includes(authSearch.toLowerCase()) &&
      (authFilter === "All" || r.status === authFilter)
    );

  const priority = open.map(({ report, index }) => ({
    report,
    index,
    ...assess(report)
  })).sort((a, b) => b.score - a.score);

  const filteredPriority = priority.filter(x =>
    priorityFilter === "All" || x.level === priorityFilter
  );

  const count = (status: string) =>
    reports.filter(r => r.status === status).length;

  const activeOffers = offers.filter(o =>
    reports[o.reportIndex]?.status !== "Resolved"
  );

  const locations = new Set(reports.map(r => r.location).filter(Boolean)).size;
  const issueTypes = new Set(reports.map(r => r.type).filter(Boolean)).size;

  // Role selection
  if (!role) return <div className="role-screen">
    <p className="eyebrow">DARK MODE</p>
    <h1>Disaster Response System</h1>
    <p className="role-question">Select your role</p>

    <div className="role-options">
      {[
        ["community", "Community", "Report problems happening in your area."],
        ["volunteer", "Volunteer", "Offer help and assist communities."],
        ["authority", "Authority", "Coordinate disaster response."]
      ].map(([r, name, text]) =>
        <button className="role-card" key={r} onClick={() => {
          setRole(r);
          setPage(r === "community" ? "dashboard" : `${r}-dashboard`);
        }}>
          <img src={`/roles/${r}.png`} alt={name} />
          <h2>{name}</h2>
          <p>{text}</p>
        </button>
      )}
    </div>
  </div>;

  // Navigation
  const nav = role === "community"
    ? [
      ["dashboard", "Dashboard"],
      ["report", "Submit Report"],
      ["updates", "Community Updates"],
      ["reports", "My Reports"]
    ]
    : role === "volunteer"
    ? [
      ["volunteer-dashboard", "Dashboard"],
      ["volunteer-needs", "Available Needs"],
      ["volunteer-profile", "My Capabilities"],
      ["volunteer-offers", "My Offers"]
    ]
    : [
      ["authority-dashboard", "Dashboard"],
      ["authority-reports", "Incoming Reports"],
      ["authority-priority", "Priority Review"]
    ];

  const panel = role === "community" ? "Community" :
    role === "volunteer" ? "Volunteer" : "Authority";

  return <div className="app">
    <aside className="sidebar">
      <h1>DARK MODE</h1>
      <p className="subtitle">{panel.toUpperCase()}</p>

      <nav>
        {nav.map(([value, label]) =>
          <button key={value} onClick={() => setPage(value)}>
            {label}
          </button>
        )}
      </nav>

      <button className="volunteer-back" onClick={() => {
        setRole("");
        setPage("dashboard");
      }}>
        Back to Role Selection
      </button>
    </aside>

    <main className="dashboard">

      {/* COMMUNITY */}
      {role === "community" && page === "dashboard" && <>
        <Header panel={panel} title="Community Dashboard">
          Keep track of your reports and stay informed about your community.
        </Header>

        <Stats items={[
          [reports.length, "Reports Submitted"],
          [count("In Progress"), "In Progress"],
          [count("Resolved"), "Resolved"]
        ]} />

        <section className="community-section">
          <div>
            <p className="eyebrow">COMMUNITY UPDATES</p>
            <h3>{locations} {locations === 1 ? "location" : "locations"} reported</h3>
            <p>{reports.length ? `${reports.length} community reports.` :
              "Reports submitted by the community will appear here."}</p>
          </div>

          <button className="report-button" onClick={() => setPage("report")}>
            + Submit Report
          </button>
        </section>
      </>}

      {role === "community" && page === "report" && <>
        <Header panel={panel} title="Submit a Report">
          Tell us what is happening so other community members can stay informed.
        </Header>

        <form className="report-form" onSubmit={e => {
          e.preventDefault();
          void submitReport();
        }}>
          <label>Location
            <input value={location} onChange={e => setLocation(e.target.value)}
              placeholder="Where is the problem?" />
          </label>

          <label>Type of Problem
            <select value={type} onChange={e => setType(e.target.value)}>
              <option value="">Select a problem</option>
              {types.map(t => <option key={t}>{t}</option>)}
            </select>
          </label>

          <label>Description
            <textarea rows={5} value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Describe what is happening..." />
          </label>

          <label>People Affected
            <input type="number" min="0" value={people}
              onChange={e => setPeople(e.target.value)}
              placeholder="Optional" />
          </label>

          <label>Attach Photo
            <input type="file" accept="image/*" onChange={choosePhoto} />
            <span className="input-help">Optional. Maximum size: 5 MB.</span>
          </label>

          {photo && <div className="photo-preview">
            <p>Photo preview</p>
            <img src={photo} alt="Preview" />
            <button type="button" className="offer-button" onClick={() => setPhoto("")}>
              Remove Photo
            </button>
          </div>}

          <button className="submit-button">Submit Report</button>
          {submitted && <p className="success-message">Report submitted successfully.</p>}
          {error && <p className="error-message">{error}</p>}
        </form>
      </>}

      {role === "community" && page === "updates" && <>
        <Header panel={panel} title="Community Updates">
          Stay informed about reported situations in different communities.
        </Header>

        <Stats className="update-stats" items={[
          [reports.length, "Reports"],
          [locations, "Locations"],
          [issueTypes, "Issue Types"]
        ]} />

        <section className="updates-tools">
          <input placeholder="Search updates..." value={searchUpdates}
            onChange={e => setSearchUpdates(e.target.value)} />

          <select value={updateFilter} onChange={e => setUpdateFilter(e.target.value)}>
            <option>All</option>
            {types.map(t => <option key={t}>{t}</option>)}
          </select>
        </section>

        <div className="updates-list">
          {!filteredUpdates.length ? <div className="update-item">
            <h3>No matching updates</h3>
          </div> : filteredUpdates.map((r, i) =>
            <div className="update-item" key={i}>
              <div className="update-content">
                <div className="update-top">
                  <div>
                    <p className="update-type">{r.type}</p>
                    <h3>{r.location}</h3>
                  </div>
                  <span className="update-status">{r.status}</span>
                </div>

                <p className="update-description">{r.description}</p>

                {r.peopleAffected && <p className="update-people">
                  People affected: {r.peopleAffected}
                </p>}
              </div>

              <Photo report={r} className="update-image" />
            </div>
          )}
        </div>
      </>}

      {role === "community" && page === "reports" && <>
        <Header panel={panel} title="My Reports">
          Reports available in the system will appear here.
        </Header>

        <div className="report-list">
          {!reports.length ? <div className="report-item">No reports yet.</div> :
            reports.map((r, i) => <div className="report-item" key={i}
              onClick={() => setExpanded(expanded === i ? null : i)}>
              <div className="report-summary">
                <div>
                  <h3>{r.type}</h3>
                  <p>{r.location}</p>
                </div>
                <span>{r.status}</span>
              </div>

              {expanded === i && <div className="report-details">
                <p><strong>Description:</strong> {r.description}</p>
                <p><strong>People affected:</strong> {r.peopleAffected || "Not provided"}</p>
                <p><strong>Status:</strong> {r.status}</p>
                <Photo report={r} className="report-image" />
              </div>}
            </div>)}
        </div>
      </>}

      {/* VOLUNTEER */}
      {role === "volunteer" && page === "volunteer-dashboard" && <>
        <Header panel={panel} title="Volunteer Dashboard">
          Help support communities through organised relief efforts.
        </Header>

        <Stats items={[
          [open.length, "Open Reports"],
          [new Set(open.map(x => x.report.location)).size, "Locations Reporting Issues"],
          [activeOffers.length, "My Offers"]
        ]} />

        <section className="community-section">
          <div>
            <p className="eyebrow">COMMUNITY SUPPORT</p>
            <h3>Help meet community needs</h3>
            <p>View requests for food, water and other relief supplies.</p>
          </div>

          <button className="report-button" onClick={() => setPage("volunteer-needs")}>
            View Available Needs
          </button>
        </section>

        <p className="volunteer-note">
          Assistance should take place through approved relief centres and under
          suitable supervision. Do not enter floodwater or restricted areas.
        </p>
      </>}

      {role === "volunteer" && page === "volunteer-needs" && <>
        <Header panel={panel} title="Available Needs">
          View community requests and see how your capabilities could help.
        </Header>

        {!skills.length && <p className="volunteer-note">
          Select areas of support in My Capabilities before offering assistance.
          <button className="offer-button" onClick={() => setPage("volunteer-profile")}>
            My Capabilities
          </button>
        </p>}

        {availability === "Not available" && <p className="volunteer-note">
          Your availability is set to Not available. Change it in My Capabilities.
        </p>}

        <section className="volunteer-tools">
          <input placeholder="Search location or problem..." value={volSearch}
            onChange={e => setVolSearch(e.target.value)} />

          <select value={volFilter} onChange={e => setVolFilter(e.target.value)}>
            <option>All</option>
            {types.map(t => <option key={t}>{t}</option>)}
          </select>
        </section>

        <p className="volunteer-note">
          Rescue and work in flooded or restricted areas must be handled by trained
          emergency responders.
        </p>

        <div className="volunteer-list">
          {!filteredVol.length ? <div className="volunteer-need">
            <h3>No matching reports</h3>
            <p>Try another search or problem type.</p>
          </div> : filteredVol.map(({ report: r, index }) => {
            const matches = suggestions(r.type).filter(s => skills.includes(s));
            const existing = offers.find(o => o.reportIndex === index);

            return <div className="volunteer-need" key={index}>
              <div className="volunteer-need-top">
                <div>
                  <p className="update-type">{r.type}</p>
                  <h3>{r.location}</h3>
                </div>
                <span className="update-status">{r.status}</span>
              </div>

              <p className="update-description">{r.description}</p>

              {r.peopleAffected && <p className="update-people">
                People affected: {r.peopleAffected}
              </p>}

              <Photo report={r} className="volunteer-image" />

              <div className="offer-details">
                <strong>Possible ways to help</strong>
                {matches.length ? matches.map(s => <p key={s}>- {s}</p>) :
                  <p>No selected capability matches this report.</p>}
              </div>

              <button className={existing ? "offer-button offered" : "offer-button"}
                disabled={availability === "Not available" || !matches.length}
                onClick={() => {
                  setOffering(index);
                  setOfferType(existing?.assistanceType || "");
                  setOfferMessage(existing?.message || "");
                }}>
                {existing ? "Edit Offer" : "Offer Assistance"}
              </button>

              {offering === index && <div className="offer-form">
                <label>What help can you provide?
                  <select value={offerType} onChange={e => setOfferType(e.target.value)}>
                    <option value="">Select assistance</option>
                    {matches.map(s => <option key={s}>{s}</option>)}
                  </select>
                </label>

                <label>Additional information
                  <textarea rows={3} value={offerMessage}
                    onChange={e => setOfferMessage(e.target.value)} />
                </label>

                <div className="offer-actions">
                  <button className="offer-button" disabled={!offerType}
                    onClick={() => saveOffer(index)}>
                    Save Offer
                  </button>

                  <button className="offer-button offered"
                    onClick={() => setOffering(null)}>
                    Cancel
                  </button>
                </div>
              </div>}
            </div>;
          })}
        </div>
      </>}

      {role === "volunteer" && page === "volunteer-profile" && <>
        <Header panel={panel} title="My Capabilities">
          Select the types of relief support you can contribute.
        </Header>

        <div className="volunteer-profile-form">
          <label>Availability
            <select value={availability} onChange={e => {
              setAvailability(e.target.value);
              setSavedProfile(false);
            }}>
              <option>Available</option>
              <option>Limited availability</option>
              <option>Not available</option>
            </select>
          </label>

          <h3>Areas of Support</h3>
          <p className="volunteer-profile-description">Select all that apply.</p>

          <div className="volunteer-skills">
            {tasks.map(s => <label className="skill-option" key={s}>
              <input type="checkbox" checked={skills.includes(s)}
                onChange={() => toggleSkill(s)} />
              <span>{s}</span>
            </label>)}
          </div>

          <button className="submit-button" onClick={() => setSavedProfile(true)}>
            Save Capabilities
          </button>

          {savedProfile && <p className="success-message">Capabilities updated.</p>}
        </div>

        <p className="volunteer-note">Do not attempt rescue work or enter unsafe areas.</p>
      </>}

      {role === "volunteer" && page === "volunteer-offers" && <>
        <Header panel={panel} title="My Offers">
          Review the relief assistance you have offered.
        </Header>

        <p className="volunteer-note">
          Offers are stored in this browser session and are not yet sent to Authority.
        </p>

        <div className="volunteer-list">
          {!offers.length ? <div className="volunteer-need">
            <h3>No offers made yet</h3>
            <button className="report-button" onClick={() => setPage("volunteer-needs")}>
              Browse Available Needs
            </button>
          </div> : offers.map(o => {
            const r = reports[o.reportIndex];
            if (!r) return null;

            return <div className="volunteer-need" key={o.reportIndex}>
              <p className="update-type">{r.type}</p>
              <h3>{r.location}</h3>
              <p>{r.description}</p>
              <p><strong>Assistance offered:</strong> {o.assistanceType}</p>
              {o.message && <p>{o.message}</p>}

              <button className="offer-button offered" onClick={() =>
                setOffers(current => current.filter(x => x.reportIndex !== o.reportIndex))
              }>
                Withdraw Offer
              </button>
            </div>;
          })}
        </div>
      </>}

      {/* AUTHORITY */}
      {role === "authority" && page === "authority-dashboard" && <>
        <Header panel={panel} title="Authority Dashboard">
          Monitor incoming reports and coordinate community response.
        </Header>

        <Stats items={[
          [reports.length, "Total Reports"],
          [count("Submitted"), "New Reports"],
          [count("Help Dispatched"), "Help Dispatched"],
          [count("Resolved"), "Resolved"]
        ]} />

        <section className="community-section">
          <div>
            <p className="eyebrow">INCOMING REPORTS</p>
            <h3>Review community submissions</h3>
            <p>Examine reports, view photographs and update their status.</p>
          </div>

          <button className="report-button" onClick={() => setPage("authority-reports")}>
            Review Reports
          </button>
        </section>

        <p className="volunteer-note">Reports may require verification.</p>
      </>}

      {role === "authority" && (page === "authority-reports" ||
        page === "authority-priority") && <>
        <Header panel={panel}
          title={page === "authority-reports" ? "Incoming Reports" : "Priority Review"}>
          {page === "authority-reports"
            ? "Review community submissions and update their status."
            : "Review open reports according to their assessed priority."}
        </Header>

        {page === "authority-priority" && <>
          <p className="volunteer-note">
            Priority assessments consider the reported issue and number of people
            affected. Verify reports and consider local conditions before making decisions.
          </p>

          <Stats className="priority-summary" items={[
            [priority.length, "Open Reports"],
            [priority.filter(x => x.level === "Critical" || x.level === "High").length,
              "High / Critical"],
            [count("Submitted"), "Awaiting Review"]
          ]} />
        </>}

        <section className="authority-tools">
          {page === "authority-reports" && <input placeholder="Search reports..."
            value={authSearch} onChange={e => setAuthSearch(e.target.value)} />}

          <select value={page === "authority-reports" ? authFilter : priorityFilter}
            onChange={e => page === "authority-reports"
              ? setAuthFilter(e.target.value)
              : setPriorityFilter(e.target.value)}>
            <option>All</option>
            {page === "authority-reports"
              ? statuses.map(s => <option key={s}>{s}</option>)
              : ["Critical", "High", "Moderate", "Low"].map(s =>
                <option key={s}>{s}</option>)}
          </select>
        </section>

        {authorityError && <p className="error-message">{authorityError}</p>}

        <div className="authority-list">
          {(page === "authority-reports" ? filteredAuth : filteredPriority).length === 0
            ? <div className="authority-report">
              <h3>No reports found</h3>
            </div>
            : (page === "authority-reports" ? filteredAuth : filteredPriority).map(item => {
              const { report: r, index } = item;
              const assessment = assess(r);

              return <div className="authority-report" key={index}>
                <div className="authority-report-top">
                  <div>
                    <p className="update-type">{r.type}</p>
                    <h3>{r.location}</h3>
                  </div>

                  {page === "authority-priority"
                    ? <span className={`priority-label ${assessment.level.toLowerCase()}`}>
                      {assessment.level} Priority
                    </span>
                    : <span className="update-status">{r.status}</span>}
                </div>

                <p className="update-description">{r.description}</p>

                {r.peopleAffected && <p className="update-people">
                  People affected: {r.peopleAffected}
                </p>}

                {page === "authority-priority" && <div className="priority-details">
                  <p><strong>Priority Score:</strong> {assessment.score}/9</p>
                  <p><strong>Issue type:</strong> +{assessment.issue} points</p>
                  <p><strong>People affected:</strong> +{assessment.people} points</p>
                </div>}

                <Photo report={r} />

                <Status
                  report={r}
                  index={index}
                  busy={busy}
                  update={updateStatus}
                />
              </div>;
            })}
        </div>
      </>}
    </main>
  </div>;
}

export default App;

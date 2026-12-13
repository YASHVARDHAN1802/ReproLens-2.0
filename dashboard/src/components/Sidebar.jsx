
function Sidebar({ activePage, onNavigate }) {
    const navigationItems = [
        { id: "dashboard", icon: "▦", label: "Dashboard" },
        { id: "incidents", icon: "◈", label: "Incidents" },
        { id: "timeline", icon: "⌁", label: "Reproduction Timeline" }
    ];

    return (
        <aside className="sidebar">
            <div className="brand">
                <div className="brand-icon">R</div>
                <div>
                    <h2>ReproLens</h2>
                    <span>Developer Intelligence</span>
                </div>
            </div>

            <div className="sidebar-section">
                <p className="sidebar-label">WORKSPACE</p>

                {navigationItems.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        className={`nav-item ${
                            activePage === item.id ? "active" : ""
                        }`}
                        onClick={() => onNavigate(item.id)}
                        style={{
                            width: "100%",
                            border: "none",
                            textAlign: "left",
                            font: "inherit",
                            cursor: "pointer"
                        }}
                    >
                        <span>{item.icon}</span>
                        {item.label}
                    </button>
                ))}
            </div>

            <div className="sidebar-section">
                <p className="sidebar-label">SYSTEM</p>

                <button
                    type="button"
                    className={`nav-item ${
                        activePage === "settings" ? "active" : ""
                    }`}
                    onClick={() => onNavigate("settings")}
                    style={{
                        width: "100%",
                        border: "none",
                        textAlign: "left",
                        font: "inherit",
                        cursor: "pointer"
                    }}
                >
                    <span>⚙</span>
                    Settings
                </button>
            </div>

            <div className="sidebar-footer">
                <div className="status-dot"></div>
                <div>
                    <strong>ReproLens Engine</strong>
                    <span>System ready</span>
                </div>
            </div>
        </aside>
    );
}

export default Sidebar;

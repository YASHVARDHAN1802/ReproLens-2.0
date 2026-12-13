
function StatsCards({ stats = {} }) {
    const cards = [
        {
            title: "Total Incidents",
            value: stats.totalIncidents ?? 0,
            change: "Captured incidents",
            icon: "◈",
            color: "blue"
        },
        {
            title: "High Severity",
            value: stats.highSeverity ?? 0,
            change: "High-severity incidents",
            icon: "⚠",
            color: "red"
        },
        {
            title: "Diagnosed",
            value: stats.diagnosed ?? 0,
            change: "Issues analyzed",
            icon: "✓",
            color: "green"
        },
        {
            title: "Pending Review",
            value: stats.pendingReview ?? 0,
            change: "Awaiting investigation",
            icon: "◷",
            color: "orange"
        }
    ];

    return (
        <div className="stats-grid">
            {cards.map(stat => (
                <div className="stat-card" key={stat.title}>
                    <div className="stat-top">
                        <span>{stat.title}</span>

                        <div className={`stat-icon ${stat.color}`}>
                            {stat.icon}
                        </div>
                    </div>

                    <h2>{stat.value}</h2>
                    <p>{stat.change}</p>
                </div>
            ))}
        </div>
    );
}

export default StatsCards;

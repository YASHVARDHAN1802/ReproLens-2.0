
function Header() {
    return (
        <header className="top-header">
            <div className="breadcrumb">
                Workspace <span>/</span> Dashboard
            </div>

            <div className="header-right">
                <div className="environment-label">
                    <span className="status-dot"></span>
                    Local Environment
                </div>

                <div className="profile-avatar">R</div>
            </div>
        </header>
    );
}

export default Header;

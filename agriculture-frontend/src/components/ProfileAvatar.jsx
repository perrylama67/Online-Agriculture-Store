import { getProfilePictureUrl } from "../api.js";

function ProfileAvatar({ src, alt, className = "" }) {
  return (
    <img
      src={getProfilePictureUrl(src)}
      alt={alt}
      className={`rounded-full object-cover ${className}`}
      onError={(event) => {
        event.currentTarget.onerror = null;
        event.currentTarget.src = "/default-avatar.svg";
      }}
    />
  );
}

export default ProfileAvatar;

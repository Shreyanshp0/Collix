import GroupListItem from './GroupListItem.jsx';

function GroupList({ groups, meta = {} }) {
  return (
    <div className="divide-y-0">
      {groups.map((group, index) => (
        <GroupListItem key={group.id || group._id} group={group} meta={meta[group.id || group._id]} artworkIndex={index} />
      ))}
    </div>
  );
}

export default GroupList;

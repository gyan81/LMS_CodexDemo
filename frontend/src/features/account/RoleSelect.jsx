import { useId } from 'react'

export function RoleSelect({ onChange }) {
  const roleId = useId()
  return (
    <div className="form-field">
      <label htmlFor={roleId}>User Type</label>
      <select id={roleId} name="role" defaultValue="" onChange={onChange} required>
        <option value="" disabled>Select user type</option>
        <option value="student">Student</option>
        <option value="faculty">Faculty</option>
        <option value="admin">Admin</option>
      </select>
    </div>
  )
}

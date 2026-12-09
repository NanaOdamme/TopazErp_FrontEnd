using System.ComponentModel.DataAnnotations;

namespace TopazErp_FrontEnd.Models;

public class UserResponseCollection
{
    
}

public class UsersListsDto
{
    public int PageNo { get; set; }
    public int TotalCount { get; set; }
    public int TotalPages { get; set; }
    public List<UsersListDto> Data { get; set; }
    public int LowerBound { get; set; }
    public int UpperBound { get; set; }
}
public class UsersListDto
{
    public long Id { get; set; }
    public bool IsActive { get; set; }
    public string FullName { get; set; }
    public string Name { get; set; }
    public string Surname { get; set; }
    public string UserName { get; set; }
    public string EmailAddress { get; set; }
    public List<UsersRolesDto> Roles { get; set; }
    public int? TenantId { get; set; }
    public string CreationTime { get; set; }
}
public class UsersRolesDto
{
    public int? TenantId { get; set; }
    public long UserId { get; set; }
    public int RoleId { get; set; }
    public DateTime CreationTime { get; set; }
    public long? CreatorUserId { get; set; }
    public long Id { get; set; }
}

public class UserDto : AuditedEntity<long>
{
    public string UserName { get; set; }
    public string Name { get; set; }
    public string Surname { get; set; }
    public string EmailAddress { get; set; }
    public bool IsActive { get; set; }
    public string FullName { get; set; }
    public DateTime? LastLoginTime { get; set; }
    public DateTime CreationTime { get; set; }
    public string[] RoleNames { get; set; }
}

public class RoleDto : AuditedEntity<int>
{
    public string Name { get; set; }
    public string DisplayName { get; set; }

    public string NormalizedName { get; set; }
    
    public string Description { get; set; }

    public List<string> GrantedPermissions { get; set; }
}

public class ChangePasswordDto
{
    public string CurrentPassword { get; set; }
    public string NewPassword { get; set; }
}

public class Permissions
{
    public string Name { get; set; }
    public string DisplayName { get; set; }
    public string Description { get; set; }
    public int Id { get; set; }
}

public class RolePermissions
{
    public int PageNo { get; set; }
    public int TotalCount { get; set; }
    public int TotalPages { get; set; }
    public List<RoleDto> Data { get; set; }
    public int LowerBound { get; set; }
    public int UpperBound { get; set; }
}
